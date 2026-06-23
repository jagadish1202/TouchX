import websockets
import inspect

try:
    print("Signature:", inspect.signature(websockets.connect))
except Exception as e:
    print("Error:", e)
