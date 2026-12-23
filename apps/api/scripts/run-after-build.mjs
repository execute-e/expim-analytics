// Для режима dev: после каждой успешной компиляции копирует SQL и запускает сервер.
process.argv[2] = 'dist';
await import('./copy-sql.mjs');
await import('../dist/main.js');
