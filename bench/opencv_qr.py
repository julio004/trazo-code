"""Read a batch of raw grayscale images with every QR path OpenCV offers.

Usage: opencv_qr.py base start. Prints one line per image: its index, trial id and 1 if read.
OpenCV can crash the process on some tiny distorted codes; the caller then restarts after that image.
"""
import json, sys
import cv2, numpy as np

cv2.setNumThreads(1)
base, start = sys.argv[1], int(sys.argv[2])
meta = json.load(open(base + '.json', encoding='utf8'))
raw = np.fromfile(base + '.bin', np.uint8)
classic, aruco = cv2.QRCodeDetector(), cv2.QRCodeDetectorAruco()
at = 0
for i, m in enumerate(meta):
    img = raw[at:at + m['w'] * m['h']].reshape(m['h'], m['w']).copy()
    at += m['w'] * m['h']
    if i < start:
        continue
    ok = 0
    for read in (classic.detectAndDecode, classic.detectAndDecodeCurved, aruco.detectAndDecode):
        try:
            if read(img)[0] == m['text']:
                ok = 1
                break
        except cv2.error:
            pass  # degenerate detection: not read
    print(i, m['t'], ok, flush=True)
