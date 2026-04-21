/// GeoGebra应用实例和状态管理
let ggbApp = null;
let isGeoGebraReady = false;

// 配置常量 - 超时时间可根据需要调整
const GEOGEBRA_TIMEOUT = 60000; // 60秒
const CHECK_INTERVAL = 500;

// ==================== GeoGebra 初始化（使用本地离线包）====================
function initGeoGebra() {
    return new Promise((resolve, reject) => {
        console.log('🚀 开始初始化GeoGebra（本地离线包版）...');

        // 检查库是否加载
        if (typeof GGBApplet === 'undefined') {
            reject(new Error('GeoGebra 库未加载，请检查 libs/geogebra/ 路径'));
            return;
        }

        const parameters = {
            appName: "classic",               // 与离线包匹配（classic 或 graphing）
            width: 800,
            height: 600,
            showToolBar: false,                // 隐藏工具栏
            showAlgebraInput: false,           // 隐藏代数输入框
            showMenuBar: false,
            showResetIcon: true,
            enableLabelDrags: false,
            enableShiftDragZoom: true,
            enableRightClick: false,
            useBrowserForJS: false,
            preventFocus: false,
            allowStyleBar: false,
            enableFileFeatures: false,
            enableCAS: false,
            enable3D: false,
            showKeyboard: false,
            // ⭐️ 关键：指定资源文件的基础路径（相对于 index.html）
            gwtUrl: "libs/geogebra/"
        };

        try {
            const applet = new GGBApplet(parameters, '5.0');
            applet.inject('ggb-element');
            window.ggbApp = applet; // 保存到全局，方便调试

            // 等待 iframe 创建
            const maxChecks = GEOGEBRA_TIMEOUT / CHECK_INTERVAL;
            let checkCount = 0;
            const timer = setInterval(() => {
                const iframe = document.querySelector('#ggb-element iframe');
                if (iframe) {
                    clearInterval(timer);
                    console.log('✅ iframe 创建成功，等待 API 就绪...');

                    // 等待 evalCommand 可用
                    waitForApiReady(applet, 30).then(() => {
                        console.log('🎉 GeoGebra 完全就绪');
                        isGeoGebraReady = true;
                        resolve(applet);
                    }).catch(err => {
                        console.warn('⚠️ API 未完全就绪，但继续', err);
                        isGeoGebraReady = true;
                        resolve(applet);
                    });
                } else if (++checkCount >= maxChecks) {
                    clearInterval(timer);
                    reject(new Error(`iframe 创建超时（${GEOGEBRA_TIMEOUT/1000}秒），请检查离线包路径`));
                } else if (checkCount % 20 === 0) {
                    console.log(`⏳ 等待 iframe 创建... (${checkCount * CHECK_INTERVAL / 1000}秒)`);
                }
            }, CHECK_INTERVAL);
        } catch (e) {
            reject(new Error('创建 GGBApplet 失败: ' + e.message));
        }
    });
}

// 等待 API 就绪（evalCommand 可用）
function waitForApiReady(app, maxAttempts = 30) {
    return new Promise((resolve, reject) => {
        let attempts = 0;
        const check = setInterval(() => {
            try {
                if (typeof app.evalCommand === 'function') {
                    clearInterval(check);
                    resolve();
                }
            } catch (e) {}
            if (++attempts >= maxAttempts) {
                clearInterval(check);
                reject(new Error('API 未就绪'));
            }
        }, 500);
    });
}

// ==================== 辅助函数：添加/移除消息 ====================
function addMessage(role, content) {
    const chatMessages = document.getElementById('chat-messages');
    const messageDiv = document.createElement('div');
    const messageId = 'msg-' + Date.now() + '-' + Math.random();
    messageDiv.id = messageId;
    messageDiv.className = `message ${role}-message`;
    
    messageDiv.innerHTML = content.replace(/\n/g, '<br>');
    
    chatMessages.appendChild(messageDiv);
    chatMessages.scrollTop = chatMessages.scrollHeight;
    return messageId;
}

function removeMessage(messageId) {
    const element = document.getElementById(messageId);
    if (element) {
        element.remove();
    }
}

// ==================== 执行GeoGebra命令（直接使用命令数组）====================
async function executeGeoGebraCommands(commands) {
    if (!ggbApp) {
        addMessage('assistant', '⚠️ GeoGebra 未初始化');
        return;
    }

    if (typeof ggbApp.evalCommand !== 'function') {
        addMessage('assistant', '⚠️ GeoGebra API 尚未就绪，请稍后重试');
        return;
    }

    if (!commands || commands.length === 0) {
        console.log('ℹ️ 没有需要执行的命令');
        return;
    }

    let successCount = 0;
    for (let i = 0; i < commands.length; i++) {
        const cmd = commands[i];
        try {
            console.log(`🔄 执行 [${i+1}/${commands.length}]: ${cmd}`);
            const result = ggbApp.evalCommand(cmd);
            console.log(`✅ 成功`, result);
            successCount++;
            await new Promise(resolve => setTimeout(resolve, 150));
        } catch (error) {
            console.error(`❌ 失败: ${cmd}`, error);
            addMessage('assistant', `命令执行失败: ${cmd} — ${error.message}`);
        }
    }

    try {
        ggbApp.refreshViews();
        console.log('🔄 画布视图已刷新');
    } catch (e) {
        console.log('刷新视图时的小问题:', e);
    }

    addMessage('assistant', `✅ 已执行 ${successCount}/${commands.length} 个图形命令`);
}

// ==================== 发送消息到后端 ====================
async function sendMessage() {
    const messageInput = document.getElementById('message-input');
    const message = messageInput.value.trim();
    
    if (!message) return;

    addMessage('user', message);
    messageInput.value = '';

    try {
        const loadingId = addMessage('assistant', '🤔 AI思考中...');
        
        const response = await fetch('http://localhost:3000/api/chat', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ message })
        });

        if (!response.ok) {
            throw new Error(`HTTP错误: ${response.status}`);
        }

        const data = await response.json();
        removeMessage(loadingId);
        
        if (data.reply) {
            addMessage('assistant', data.reply);
            // 直接使用后端返回的命令数组
            if (data.commands && data.commands.length) {
                await executeGeoGebraCommands(data.commands);
            }
        } else {
            addMessage('assistant', data.error || '抱歉，AI暂时无法处理您的请求。');
        }
    } catch (error) {
        console.error('发送消息失败:', error);
        removeMessage(loadingId);
        addMessage('assistant', '❌ 网络错误: ' + error.message + '\n\n请检查：\n• 后端服务器是否运行\n• 网络连接是否正常');
    }
}

// ==================== 控制按钮功能 ====================
function addControlButtons() {
    const panel = document.querySelector('.geogebra-panel');
    if (!panel) return;

    const buttonContainer = document.createElement('div');
    buttonContainer.style.position = 'absolute';
    buttonContainer.style.top = '10px';
    buttonContainer.style.left = '10px';
    buttonContainer.style.zIndex = '1000';
    buttonContainer.style.display = 'flex';
    buttonContainer.style.gap = '10px';
    buttonContainer.style.flexDirection = 'column';
    
    const testBtn = document.createElement('button');
    testBtn.textContent = '🧪 测试画布';
    testBtn.style.padding = '10px 16px';
    testBtn.style.backgroundColor = '#28a745';
    testBtn.style.color = 'white';
    testBtn.style.border = 'none';
    testBtn.style.borderRadius = '6px';
    testBtn.style.cursor = 'pointer';
    testBtn.style.fontSize = '14px';
    testBtn.style.fontWeight = 'bold';
    testBtn.onclick = testGeoGebraBasic;
    
    const clearBtn = document.createElement('button');
    clearBtn.textContent = '🗑️ 清空画布';
    clearBtn.style.padding = '10px 16px';
    clearBtn.style.backgroundColor = '#dc3545';
    clearBtn.style.color = 'white';
    clearBtn.style.border = 'none';
    clearBtn.style.borderRadius = '6px';
    clearBtn.style.cursor = 'pointer';
    clearBtn.style.fontSize = '14px';
    clearBtn.style.fontWeight = 'bold';
    clearBtn.onclick = clearGeoGebraCanvas;
    
    const coordBtn = document.createElement('button');
    coordBtn.textContent = '📐 重置坐标系';
    coordBtn.style.padding = '10px 16px';
    coordBtn.style.backgroundColor = '#0078d4';
    coordBtn.style.color = 'white';
    coordBtn.style.border = 'none';
    coordBtn.style.borderRadius = '6px';
    coordBtn.style.cursor = 'pointer';
    coordBtn.style.fontSize = '14px';
    coordBtn.style.fontWeight = 'bold';
    coordBtn.onclick = resetCoordinateSystem;
    
    const refreshBtn = document.createElement('button');
    refreshBtn.textContent = '🔄 重新加载';
    refreshBtn.style.padding = '10px 16px';
    refreshBtn.style.backgroundColor = '#ffc107';
    refreshBtn.style.color = 'black';
    refreshBtn.style.border = 'none';
    refreshBtn.style.borderRadius = '6px';
    refreshBtn.style.cursor = 'pointer';
    refreshBtn.style.fontSize = '14px';
    refreshBtn.style.fontWeight = 'bold';
    refreshBtn.onclick = () => location.reload();
    
    buttonContainer.appendChild(testBtn);
    buttonContainer.appendChild(clearBtn);
    buttonContainer.appendChild(coordBtn);
    buttonContainer.appendChild(refreshBtn);
    panel.appendChild(buttonContainer);
}

function testGeoGebraBasic() {
    if (!isGeoGebraReady || !ggbApp) {
        alert('GeoGebra画布未就绪，请等待初始化完成或尝试重新加载');
        return;
    }
    
    try {
        addMessage('assistant', '🧪 开始画布功能测试...');
        
        ggbApp.reset();
        
        const testCommands = [
            'A = (1, 2)',
            'B = (4, 5)',
            's = Segment(A, B)',
            'f(x) = x^2',
            'SetColor(A, 255, 0, 0)',
            'SetColor(B, 0, 255, 0)',
            'SetColor(s, 0, 0, 255)',
            'SetPointSize(A, 8)',
            'SetPointSize(B, 8)'
        ];
        
        let successCount = 0;
        testCommands.forEach((cmd, idx) => {
            try {
                ggbApp.evalCommand(cmd);
                successCount++;
            } catch (e) {
                console.error(`命令 ${idx+1} 失败:`, e);
            }
        });
        
        setTimeout(() => {
            ggbApp.setCoordSystem(-5, 5, -5, 5);
            ggbApp.refreshViews();
        }, 500);
        
        addMessage('assistant', `🎉 测试完成！成功执行 ${successCount}/${testCommands.length} 个命令`);
    } catch (error) {
        addMessage('assistant', '❌ 测试失败: ' + error.message);
    }
}

function clearGeoGebraCanvas() {
    if (ggbApp && isGeoGebraReady) {
        ggbApp.reset();
        ggbApp.setCoordSystem(-5, 5, -5, 5);
        addMessage('assistant', '🗑️ 画布已清空');
    }
}

function resetCoordinateSystem() {
    if (ggbApp && isGeoGebraReady) {
        ggbApp.setCoordSystem(-5, 5, -5, 5);
        addMessage('assistant', '📐 坐标系已重置');
    }
}

// ==================== 初始化入口 ====================
document.addEventListener('DOMContentLoaded', function() {
    console.log('📄 页面DOM加载完成，开始初始化GeoGebra（本地离线包版）');
    
    const statusId = addMessage('assistant', '🔄 正在初始化GeoGebra画布...\n\n💡 使用本地离线包，请稍候');
    
    // 清理可能的旧iframe
    const oldIframes = document.querySelectorAll('#ggb-element iframe');
    oldIframes.forEach(iframe => iframe.remove());
    
    initGeoGebra()
        .then(app => {
            console.log('🎉 GeoGebra初始化成功!');
            removeMessage(statusId);
            addMessage('assistant', '✅ GeoGebra画布已准备就绪！\n\n您可以：\n• 点击"测试画布"按钮验证功能\n• 描述想要绘制的图形\n• 开始探索数学之美！');
            addControlButtons();
        })
        .catch(error => {
            console.error('❌ GeoGebra初始化失败:', error);
            removeMessage(statusId);
            addMessage('assistant', `❌ 画布初始化失败: ${error.message}\n\n💡 建议：\n1. 检查 libs/geogebra/ 文件夹是否存在且包含 deployggb.js\n2. 确保使用 Live Server 访问（http://...）\n3. 查看浏览器控制台错误详情`);
        });
});

// 回车发送
document.addEventListener('DOMContentLoaded', function() {
    const messageInput = document.getElementById('message-input');
    if (messageInput) {
        messageInput.addEventListener('keypress', function(e) {
            if (e.key === 'Enter') {
                sendMessage();
            }
        });
        setTimeout(() => messageInput.focus(), 1000);
    }
});

// 全局错误处理
window.addEventListener('error', (e) => console.error('全局错误:', e.error));
window.addEventListener('unhandledrejection', (e) => console.error('未处理的Promise拒绝:', e.reason));