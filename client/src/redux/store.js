import { configureStore } from '@reduxjs/toolkit'
import userReducer from './userSlice'


export const store = configureStore({
  reducer: {
        user : userReducer
  },
  // The live socket object is kept in the store on purpose.
  middleware: (getDefaultMiddleware) => getDefaultMiddleware({ serializableCheck: false }),
})