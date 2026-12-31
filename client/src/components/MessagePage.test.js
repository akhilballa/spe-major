import { act, render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import MessagePage from './MessagePage';
import { store } from '../redux/store';
import { setSocketConnection, setUser } from '../redux/userSlice';

jest.mock('../helpers/api', () => ({ errorMessage: () => 'error' }));

const fakeSocket = () => {
  const handlers = {};
  return {
    connected: true,
    emit: jest.fn(),
    on: (event, handler) => { (handlers[event] = handlers[event] || []).push(handler); },
    off: (event, handler) => { handlers[event] = handlers[event].filter((h) => h !== handler); },
    receive: (event, data) => act(() => handlers[event].forEach((handler) => handler(data))),
  };
};

test('a message from another chat does not appear in the open one', () => {
  window.HTMLElement.prototype.scrollIntoView = jest.fn();
  const socket = fakeSocket();
  store.dispatch(setUser({ _id: 'me', name: 'Me' }));
  store.dispatch(setSocketConnection(socket));

  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={['/B']}>
        <Routes><Route path='/:userId' element={<MessagePage />} /></Routes>
      </MemoryRouter>
    </Provider>
  );

  socket.receive('message', { userId: 'B', messages: [{ _id: '1', text: 'hello from B', msgByUserId: 'B' }] });
  socket.receive('new message', { userId: 'C', message: { _id: '2', text: 'hello from C', msgByUserId: 'C' } });
  socket.receive('new message', { userId: 'B', message: { _id: '3', text: 'more from B', msgByUserId: 'B' } });

  expect(screen.getByText('hello from B')).toBeInTheDocument();
  expect(screen.getByText('more from B')).toBeInTheDocument();
  expect(screen.queryByText('hello from C')).toBeNull();
});
