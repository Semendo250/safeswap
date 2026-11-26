import api from './axios';

// history = last few messages: [{ role: 'user' | 'assistant', text: '...' }]
export function askAssistant(message, history = []) {
  return api.post('/assistant', { message, history }, { timeout: 30000 });
}