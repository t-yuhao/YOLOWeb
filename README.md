# 🚀 1. 导出训练好的YOLO模型为ONNX

``` python
from ultralytics import YOLO

# 加载一个预训练的YOLOv8n模型
# 如果本地没有yolov8n.pt，它会自动下载
model = YOLO('yolov8n.pt')

# 导出模型为ONNX格式
# input_shape: [1, 3, 640, 640]
# opset: 推荐12或更高版本以获得良好兼容性
model.export(format='onnx', imgsz=640, opset=12)
·
print("✅ 模型已成功导出为 yolov8n.onnx")

```
``` bash
yolo export model=yolov8n.pt format=onnx imgsz=640 opset=12
```

## 🛠️ 2. 安装ONNX Runtime
💻 CPU版本
``` bash
pip install onnxruntime opencv-python numpy
```
⚡ GPU版本

# 安装GPU版本
``` bash
pip install onnxruntime-gpu opencv-python numpy
```

## ▶️ 3. 启动

在终端中，进入到项目文件夹。

运行命令: `python -m http.serve` 🚀

在浏览器中打开网址: http://localhost:8000 🌐