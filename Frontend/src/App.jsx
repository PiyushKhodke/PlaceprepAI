import React from 'react';
import { RouterProvider } from 'react-router-dom';
import { router } from './app.router.jsx';
import { AuthProvider } from './features/auth/auth.context.jsx';

const App = () => (
  <AuthProvider>
    <RouterProvider router={router} />
  </AuthProvider>
);

export default App;