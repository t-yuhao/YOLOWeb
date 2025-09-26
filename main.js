// 全局变量
let session;
let labels = [];
const modelInputShape = [1, 3, 640, 640];
let folderImages = []; // 新增: 存储文件夹中的图片文件
let currentImageIndex = -1; // 新增: 当前显示的图片索引

// DOM元素
const navContainer = document.getElementById('image-navigation'); // 新增
const prevBtn = document.getElementById('prev-image'); // 新增
const nextBtn = document.getElementById('next-image'); // 新增
const imageCounter = document.getElementById('image-counter'); // 新增
// DOM元素
const modelInput = document.getElementById('model-input');
const labelsInput = document.getElementById('labels-input');
const imageInput = document.getElementById('image-input');
const videoInput = document.getElementById('video-input');
const folderInput = document.getElementById('folder-input');
const canvas = document.getElementById('display-canvas');
const video = document.getElementById('video-source');
const ctx = canvas.getContext('2d');
const statusP = document.getElementById('status');
const resultsTableBody = document.querySelector('#results-table tbody');
const closeBtn = document.getElementById('close-button'); // 新增
// --- 1. 事件监听 ---
closeBtn.addEventListener('click', clearDisplay); // 新增
// --- 1. 事件监听 ---
modelInput.addEventListener('change', loadModel);
labelsInput.addEventListener('change', loadLabels);
imageInput.addEventListener('change', handleImage);
videoInput.addEventListener('change', handleVideo);
folderInput.addEventListener('change', handleFolder);
prevBtn.addEventListener('click', showPrevImage); // 新增
nextBtn.addEventListener('click', showNextImage); // 新增
// --- 2. 模型和标签加载 ---
async function loadModel(event) {
    const file = event.target.files[0];
    if (!file) return;
    statusP.textContent = 'Status: Loading model...';
    try {
        const buffer = await file.arrayBuffer();
        // 推荐使用 'webgl' 以获得GPU加速
        session = await ort.InferenceSession.create(buffer, { executionProviders: ['webgl', 'wasm'] });
        statusP.textContent = `Status: Model loaded using ${session.providers}. Waiting for labels.`;
    } catch (e) {
        statusP.textContent = `Status: Error loading model - ${e.message}`;
    }
}

async function loadLabels(event) {
    const file = event.target.files[0];
    if (!file) return;
    try {
        const text = await file.text();
        labels = text.split('\n').map(label => label.trim()).filter(label => label);
        statusP.textContent = 'Status: Model and labels loaded. Ready to detect!';
        statusP.style.color = 'green';
    } catch (e) {
        statusP.textContent = `Status: Error loading labels - ${e.message}`;
    }
}

// --- 3. 输入处理 ---

// 新增: 清除显示区域和相关状态的函数
function clearDisplay() {
    // 1. 清空画布
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    // 可选: 绘制一个提示信息
    canvas.width = 640; // 重置为默认尺寸
    canvas.height = 480;
    ctx.fillStyle = '#f0f0f0';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#999';
    ctx.font = '20px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Load an image or video to start', canvas.width / 2, canvas.height / 2);


    // 2. 停止并隐藏视频
    video.pause();
    video.src = '';
    video.style.display = 'none';

    // 3. 隐藏关闭按钮和导航按钮
    closeBtn.style.display = 'none';
    navContainer.style.display = 'none';

    // 4. 清空检测结果表格
    resultsTableBody.innerHTML = '';
    
    // 5. 重置文件输入框的值，这样用户可以重新加载同一个文件
    imageInput.value = '';
    videoInput.value = '';
    folderInput.value = '';
    
    // 6. 重置文件夹图片状态
    folderImages = [];
    currentImageIndex = -1;

    // 7. 更新状态文本
    statusP.textContent = 'Status: Cleared. Ready to detect!';
    statusP.style.color = 'green';
}

function handleImage(event) {
    // 新增: 隐藏文件夹导航并重置状态
    navContainer.style.display = 'none';
    folderImages = [];
    currentImageIndex = -1;

    const file = event.target.files[0];
    if (!file) return;
    const reader = new FileReader();

    // const file = event.target.files[0];
    // if (!file) return;
    // const reader = new FileReader();
    reader.onload = function(e) {
        const img = new Image();
        img.onload = async () => {
            closeBtn.style.display = 'block'; // 新增
            await detect(img);
        };
        img.src = e.target.result;
    };
    reader.readAsDataURL(file);
}

function handleVideo(event) {
    // 新增: 隐藏文件夹导航并重置状态
    navContainer.style.display = 'none';
    folderImages = [];
    currentImageIndex = -1;

    const file = event.target.files[0];
    if (!file) return;
    // const reader = new FileReader();
    // const file = event.target.files[0];
    // if (!file) return;
    const url = URL.createObjectURL(file);
    video.src = url;
    video.style.display = 'block';
    closeBtn.style.display = 'block'; // 新增
    video.play();
    
    video.onloadedmetadata = () => {
        // 调整canvas尺寸以匹配视频
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        detectVideoFrame();
    };
}

// 修改后的 handleFolder 函数
async function handleFolder(event) {
    const files = event.target.files;
    if (files.length === 0) return;

    // 清空旧数据并隐藏导航
    folderImages = [];
    currentImageIndex = -1;
    navContainer.style.display = 'none';

    // 过滤出图片文件并存入数组
    for (const file of files) {
        if (file.type.startsWith('image/')) {
            folderImages.push(file);
        }
    }

    if (folderImages.length > 0) {
        currentImageIndex = 0;
        await displayFolderImage(); // 显示第一张图片
        navContainer.style.display = 'flex'; // 显示导航UI
        closeBtn.style.display = 'block'; // 新增
    } else {
        alert("No image files found in the selected folder.");
    }
}

// 新增: 显示文件夹中指定索引的图片
async function displayFolderImage() {
    if (currentImageIndex < 0 || currentImageIndex >= folderImages.length) {
        return;
    }

    const file = folderImages[currentImageIndex];
    statusP.textContent = `Status: Processing ${file.name}...`;

    const reader = new FileReader();
    const promise = new Promise((resolve) => {
        reader.onload = (e) => {
            const img = new Image();
            img.onload = async () => {
                await detect(img);
                updateNavControls(); // 更新导航状态
                resolve();
            };
            img.src = e.target.result;
        };
    });
    reader.readAsDataURL(file);
    await promise;
}

// 新增: 更新导航按钮和计数器的状态
function updateNavControls() {
    imageCounter.textContent = `${currentImageIndex + 1} / ${folderImages.length}`;
    prevBtn.disabled = currentImageIndex === 0;
    nextBtn.disabled = currentImageIndex === folderImages.length - 1;
}

// 新增: “上一张”按钮的点击处理函数
async function showPrevImage() {
    if (currentImageIndex > 0) {
        currentImageIndex--;
        await displayFolderImage();
    }
}

// 新增: “下一张”按钮的点击处理函数
async function showNextImage() {
    if (currentImageIndex < folderImages.length - 1) {
        currentImageIndex++;
        await displayFolderImage();
    }
}


// --- 4. 核心检测逻辑 ---
async function detect(image) {
    if (!session || labels.length === 0) {
        alert("Please load a model and labels file first.");
        return;
    }
    statusP.textContent = 'Status: Detecting...';

    // a. 预处理
    const [inputTensor, scale, resizedW, resizedH] = preprocess(image);

    // b. 推理
    const feeds = { [session.inputNames[0]]: inputTensor };
    const results = await session.run(feeds);
    const outputData = results[session.outputNames[0]].data;

    // c. 后处理
    const boxes = postprocess(outputData, scale, resizedW, resizedH);

    // d. 绘制结果
    drawResults(image, boxes);
    statusP.textContent = 'Status: Detection complete.';
}

function detectVideoFrame() {
    if (!video.paused && !video.ended) {
        detect(video).then(() => {
            requestAnimationFrame(detectVideoFrame);
        });
    }
}

// --- 5. 辅助函数 ---

function preprocess(source) {
    const [w, h] = [source.width || source.videoWidth, source.height || source.videoHeight];
    const [inputW, inputH] = modelInputShape.slice(2);
    const scale = Math.min(inputW / w, inputH / h);
    const resizedW = Math.round(w * scale);
    const resizedH = Math.round(h * scale);

    const tempCanvas = document.createElement('canvas');
    tempCanvas.width = inputW;
    tempCanvas.height = inputH;
    const tempCtx = tempCanvas.getContext('2d');
    tempCtx.fillStyle = '#727272'; // 灰色填充
    tempCtx.fillRect(0, 0, inputW, inputH);

    const offsetX = (inputW - resizedW) / 2;
    const offsetY = (inputH - resizedH) / 2;
    tempCtx.drawImage(source, offsetX, offsetY, resizedW, resizedH);

    const imageData = tempCtx.getImageData(0, 0, inputW, inputH);
    const { data } = imageData;
    const float32Data = new Float32Array(inputW * inputH * 3);
    
    // NCHW 格式转换
    for (let i = 0; i < inputW * inputH; i++) {
        float32Data[i] = data[i * 4] / 255.0; // R
        float32Data[i + inputW * inputH] = data[i * 4 + 1] / 255.0; // G
        float32Data[i + 2 * inputW * inputH] = data[i * 4 + 2] / 255.0; // B
    }
    
    const tensor = new ort.Tensor('float32', float32Data, modelInputShape);
    return [tensor, scale, resizedW, resizedH];
}

function postprocess(outputData, scale, resizedW, resizedH) {
    const [inputW, inputH] = modelInputShape.slice(2);
    const boxes = [];
    
    // YOLOv8 输出是 [1, 84, 8400]，需要转置
    const numClasses = labels.length;
    const numBoxes = outputData.length / (4 + numClasses);
    const transposedData = [];
    for (let i = 0; i < numBoxes; i++) {
        const boxData = [];
        for (let j = 0; j < 4 + numClasses; j++) {
            boxData.push(outputData[j * numBoxes + i]);
        }
        transposedData.push(boxData);
    }
    
    for (const boxData of transposedData) {
        const scores = boxData.slice(4);
        const maxScore = Math.max(...scores);
        if (maxScore < 0.45) continue; // 置信度阈值
        
        const classId = scores.indexOf(maxScore);
        const [cx, cy, w, h] = boxData.slice(0, 4);
        
        // 坐标转换回原始图像尺寸
        const x = (cx - (inputW - resizedW) / 2) / scale;
        const y = (cy - (inputH - resizedH) / 2) / scale;
        const boxWidth = w / scale;
        const boxHeight = h / scale;
        
        boxes.push({
            label: labels[classId],
            score: maxScore,
            box: [x - boxWidth / 2, y - boxHeight / 2, boxWidth, boxHeight]
        });
    }

    return nonMaxSuppression(boxes);
}

// NMS (非极大值抑制) 的简单实现
function nonMaxSuppression(boxes, iouThreshold = 0.45) {
    boxes.sort((a, b) => b.score - a.score);
    const result = [];
    while (boxes.length > 0) {
        result.push(boxes[0]);
        boxes = boxes.slice(1).filter(box => {
            const iou = calculateIoU(boxes[0].box, box.box);
            return iou < iouThreshold;
        });
    }
    return result;
}

function calculateIoU(box1, box2) {
    const [x1, y1, w1, h1] = box1;
    const [x2, y2, w2, h2] = box2;
    const interX1 = Math.max(x1, x2);
    const interY1 = Math.max(y1, y2);
    const interX2 = Math.min(x1 + w1, x2 + w2);
    const interY2 = Math.min(y1 + h1, y2 + h2);
    const interArea = Math.max(0, interX2 - interX1) * Math.max(0, interY2 - interY1);
    const unionArea = w1 * h1 + w2 * h2 - interArea;
    return interArea / unionArea;
}

function drawResults(image, boxes) {
    canvas.width = image.width || image.videoWidth;
    canvas.height = image.height || image.videoHeight;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    
    resultsTableBody.innerHTML = ''; // 清空表格

    for (const { label, score, box } of boxes) {
        const [x, y, w, h] = box;
        ctx.strokeStyle = 'green';
        ctx.lineWidth = 2;
        ctx.strokeRect(x, y, w, h);

        ctx.fillStyle = 'green';
        ctx.font = '16px sans-serif';
        const text = `${label} ${(score * 100).toFixed(1)}%`;
        ctx.fillText(text, x, y > 20 ? y - 5 : 20);
        
        // 更新表格
        const row = resultsTableBody.insertRow();
        row.innerHTML = `<td>${label}</td><td>${score.toFixed(3)}</td><td>${[x,y,w,h].map(Math.round).join(', ')}</td>`;
    }
}