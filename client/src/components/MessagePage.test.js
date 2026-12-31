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

const openChat = () => {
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
  return socket;
};

test('a message from another chat does not appear in the open one', () => {
  const socket = openChat();

  socket.receive('message', { userId: 'B', messages: [{ _id: '1', text: 'hello from B', msgByUserId: 'B' }] });
  socket.receive('new message', { userId: 'C', message: { _id: '2', text: 'hello from C', msgByUserId: 'C' } });
  socket.receive('new message', { userId: 'B', message: { _id: '3', text: 'more from B', msgByUserId: 'B' } });

  expect(screen.getByText('hello from B')).toBeInTheDocument();
  expect(screen.getByText('more from B')).toBeInTheDocument();
  expect(screen.queryByText('hello from C')).toBeNull();
});

test('ticks change and a deleted message disappears, in this chat only', () => {
  const socket = openChat();
  socket.receive('message', { userId: 'B', messages: [
    { _id: '1', text: 'mine', msgByUserId: 'me' },
    { _id: '2', text: 'answer', msgByUserId: 'B', replyTo: { _id: '1', text: 'mine', msgByUserId: 'me' } },
  ] });
  expect(screen.getByTitle('Sent')).toBeInTheDocument();

  socket.receive('message status', { userId: 'C', messageIds: ['1'], status: 'seen' });
  expect(screen.getByTitle('Sent')).toBeInTheDocument();
  socket.receive('message status', { userId: 'B', messageIds: ['1'], status: 'delivered' });
  expect(screen.getByTitle('Delivered')).toBeInTheDocument();
  socket.receive('message status', { userId: 'B', messageIds: ['1'], status: 'seen' });
  expect(screen.getByTitle('Read')).toBeInTheDocument();

  socket.receive('message deleted', { userId: 'B', messageId: '1' });
  expect(screen.queryByText('mine')).toBeNull();
  expect(screen.getAllByText('This message was deleted')).toHaveLength(2);
  expect(screen.getByText('answer')).toBeInTheDocument();
});
