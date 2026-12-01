import api from './axios';

// history = last few messages: [{ role: 'user' | 'assistant', text: '...' }]
export function askAssistant(message, history = [], lang = 'en') {
  return api.post('/assistant', { message, history, lang }, { timeout: 35000 });
}