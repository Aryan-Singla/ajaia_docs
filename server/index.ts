import { createApp } from './app.js';
import { createDatabase } from './db.js';

const PORT = Number(process.env.PORT || 3001);
const db = createDatabase();
const app = createApp(db);

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Ajaia Docs server listening on http://localhost:${PORT}`);
});
