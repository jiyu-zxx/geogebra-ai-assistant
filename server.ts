import * as express from 'express';

const app = express();
const port = 3000;

app.use(express.json());

app.get('/', (req, res) => {
  res.json({ 
    message: '🎉 GeoGebra AI助手服务器运行成功！',
    location: '项目位于D盘',
    timestamp: new Date().toISOString()
  });
});

app.listen(port, () => {
  console.log(`🚀 服务器运行在 http://localhost:${port}`);
  console.log(`📁 项目路径: D:\\geogebra-ai-assistant`);
});