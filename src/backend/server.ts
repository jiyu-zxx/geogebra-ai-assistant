import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';

// 加载环境变量
dotenv.config();

const app = express();
const port = 3000;

// 中间件配置
app.use(cors()); // 允许跨域请求
app.use(express.json()); // 解析JSON请求体

// 基础路由 - 健康检查
app.get('/', (req, res) => {
  res.json({ 
    message: '🎉 GeoGebra AI助手服务器运行成功！',
    location: '项目位于D盘',
    timestamp: new Date().toISOString(),
    version: '1.0.0'
  });
});

// 聊天API端点
app.post('/api/chat', async (req, res) => {
  const { message } = req.body;

  console.log('收到聊天请求:', message);

  // 验证请求数据
  if (!message || typeof message !== 'string') {
    return res.status(400).json({ 
      error: '消息不能为空，且必须是字符串类型' 
    });
  }

  if (message.trim().length === 0) {
    return res.status(400).json({ 
      error: '消息内容不能为空' 
    });
  }

  try {
    // 模拟AI回复（第3天会替换为真实的DeepSeek API调用）
    const aiResponse = await simulateAIResponse(message);
    
    // 解析GeoGebra命令（使用改进的正则）
    const commands = parseGeoGebraCommands(aiResponse);
    
    console.log('AI回复:', aiResponse);
    console.log('解析的命令:', commands);

    // 返回响应（包含独立的commands数组）
    res.json({
      reply: aiResponse,
      commands: commands,
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    console.error('处理聊天请求时出错:', error);
    res.status(500).json({ 
      error: 'AI服务暂时不可用',
      reply: '抱歉，我现在无法处理您的请求。请稍后重试。'
    });
  }
});

// 模拟AI回复函数（第3天会替换为真实API调用）
async function simulateAIResponse(userMessage: string): Promise<string> {
  // 模拟网络延迟
  await new Promise(resolve => setTimeout(resolve, 1000));
  
  const lowerMessage = userMessage.toLowerCase();
  
  // 根据用户消息生成不同的回复
  if (lowerMessage.includes('点') || lowerMessage.includes('point')) {
    return `好的，我来帮你创建一个点。
    
我已经在坐标(2, 3)创建了点A。

ggb:A=(2,3)
ggb:SetVisibleInView(A,1)`;
  }
  
  if (lowerMessage.includes('线段') || lowerMessage.includes('segment')) {
    return `好的，我来创建一条线段。
    
我先创建两个点A和B，然后连接它们形成线段。

ggb:A=(1,2)
ggb:B=(4,5)
ggb:Segment(A,B)`;
  }
  
  if (lowerMessage.includes('圆') || lowerMessage.includes('circle')) {
    return `好的，我来画一个圆。
    
我创建了一个以点A为圆心，半径为3的圆。

ggb:A=(0,0)
ggb:Circle(A,3)`;
  }
  
  if (lowerMessage.includes('三角') || lowerMessage.includes('triangle')) {
    return `好的，我来创建一个三角形。
    
我创建了三个点并连接成三角形ABC。

ggb:A=(1,1)
ggb:B=(4,1)
ggb:C=(2,4)
ggb:Polygon(A,B,C)`;
  }
  
  if (lowerMessage.includes('正方') || lowerMessage.includes('square')) {
    return `好的，我来创建一个正方形。
    
我创建了一个以(1,1)为起点，边长为3的正方形。

ggb:Polygon((1,1),(4,1),(4,4),(1,4))`;
  }
  
  // 默认回复
  return `我理解您想要绘制: "${userMessage}"。

目前我支持创建点、线段、圆、三角形、正方形等基本图形。

请尝试更具体地描述，比如：
• "画一个点A在坐标(1,2)"
• "创建一条线段AB" 
• "绘制一个半径为3的圆"

ggb:A=(1,1)
ggb:SetColor(A,255,0,0)`;
}

// 解析GeoGebra命令（改进版：使用稳健正则）
function parseGeoGebraCommands(text: string): string[] {
  const regex = /ggb:(.*?)(?=\s*ggb:|$)/gs;
  const commands: string[] = [];
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    commands.push(match[1].trim());
  }
  console.log(`从文本中解析出 ${commands.length} 个命令`, commands);
  return commands;
}

// 启动服务器
app.listen(port, () => {
  console.log(`🚀 服务器运行在 http://localhost:${port}`);
  console.log(`📁 项目路径: D:\\geogebra-ai-assistant`);
  console.log(`💡 前端访问: 请用Live Server打开 src/frontend/index.html`);
  console.log(`🔧 开发模式: 使用 'npm run dev:all' 同时启动前后端`);
});