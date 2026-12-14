import app from './src/app.js';

const PORT = Number(process.env.PORT) || 5000;

app.listen(PORT, () => {
  console.log(`PawMap Đà Nẵng đang chạy tại http://localhost:${PORT}`);
});
