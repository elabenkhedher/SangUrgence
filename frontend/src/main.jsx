/**
 * @file main.jsx
 * Point d'entrée React : monte l'application dans #root et fournit le client Apollo à toute l'arborescence.
 */
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { ApolloProvider } from '@apollo/client/react';

import { client } from './apollo/client.js';
import App from './App.jsx';
import './index.css';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ApolloProvider client={client}>
      <App />
    </ApolloProvider>
  </StrictMode>
);
