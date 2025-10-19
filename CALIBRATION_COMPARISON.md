# 보정 시스템 비교 분석

## 📋 요약

| 항목                 | CLI 버전                            | 웹 버전                             | 상태   |
| -------------------- | ----------------------------------- | ----------------------------------- | ------ |
| **포인트 개수**      | 5-point                             | 5-point                             | ✅ 동일 |
| **포인트 순서**      | [(1,1), (0,0), (2,0), (0,2), (2,2)] | [(1,1), (0,0), (2,0), (0,2), (2,2)] | ✅ 동일 |
| **Kalman Filter**    | 지원 (--filter kalman)              | ❌ 미지원                            | ⚠️ 누락 |
| **샘플 수집 방식**   | 시간 기반 (1초)                     | 개수 기반 (25개)                    | ⚠️ 차이 |
| **Pulse 애니메이션** | sin 기반, 1초                       | setTimeout, 1초                     | ✅ 유사 |
| **Capture 링**       | 360도 progress arc                  | SVG progress ring                   | ✅ 유사 |

---

## 1. 포인트 시스템

### ✅ 완전 동일

**CLI (`five_point.py`):**
```python
order = [(1, 1), (0, 0), (2, 0), (0, 2), (2, 2)]
pts = compute_grid_points(order, sw, sh)
```

**백엔드 (`calibration.py`):**
```python
if self.method == CalibrationMethod.FIVE_POINT:
    order = [(1, 1), (0, 0), (2, 0), (0, 2), (2, 2)]
points = self._compute_grid_points(order)
```

**Grid 계산 로직:**
- 동일한 `margin_ratio = 0.10` (10% 여백)
- 동일한 좌표 계산식
- 순서: 중앙 → 좌상 → 우상 → 좌하 → 우하

---

## 2. Kalman Filter

### ❌ 웹 버전에 누락

**CLI 버전 지원:**
```python
# demo.py
if filter_method == "kalman":
    kalman = make_kalman()
    smoother = KalmanSmoother(kalman)
    smoother.tune(gaze_estimator, camera_index=camera_index)
elif filter_method == "kde":
    smoother = KDESmoother(screen_width, screen_height, confidence=confidence_level)
else:
    smoother = NoSmoother()
```

**qt_demo.py에서 Kalman 튜닝:**
```python
if filt == "kalman":
    kalman = make_kalman()
    saved_cov = self.user_store.kalman_cov(self.username)
    if saved_cov is not None:
        kalman.measurementNoiseCov = saved_cov
    self.smoother = KalmanSmoother(kalman)
    if saved_cov is None:
        self.smoother.tune(self.gaze_estimator, self.cap)
```

**웹 버전 (`backend/api/main.py`):**
```python
class GazeTracker:
    def __init__(self):
        self.gaze_estimator = GazeEstimator(model_name=settings.model_name)
        # ❌ smoother/filter 없음!
```

**문제:**
- 실시간 시선 추적 시 노이즈 제거 없음
- 떨림(jitter) 발생 가능
- CLI/Qt 데모보다 품질 낮음

---

## 3. 보정 워크플로우

### ⚠️ 샘플 수집 방식 차이

**CLI 버전 (`_pulse_and_capture`):**
```python
def _pulse_and_capture(
    gaze_estimator,
    cap,
    pts,
    sw: int,
    sh: int,
    pulse_d: float = 1.0,    # 1초 pulse
    cd_d: float = 1.0,       # 1초 capture
):
    for x, y in pts:
        # 1초 동안 pulse 애니메이션
        ps = time.time()
        while time.time() - ps < pulse_d:
            # pulse animation
            ...
        
        # 1초 동안 capture
        cs = time.time()
        while time.time() - cs < cd_d:
            # 얼굴 특징이 있으면 계속 수집
            ft, blink = gaze_estimator.extract_features(frame)
            if ft is not None and not blink:
                feats.append(ft)      # 수집 개수 제한 없음
                targs.append([x, y])
```

**특징:**
- 시간 기반 (각 포인트 2초: 1초 pulse + 1초 capture)
- 1초 capture 동안 **가능한 모든 프레임 수집**
- 보통 30fps → **약 30개 샘플/포인트**
- 총 5포인트 × 30샘플 = **약 150개 샘플**

**웹 버전:**
```javascript
// CalibrationPage.jsx
const samplesPerPoint = 25  // 고정!

const collectSample = async (features) => {
  if (samplesCollected >= samplesPerPoint || !sessionId) return
  
  // POST /api/calibration/collect
  await fetch('/api/calibration/collect', {
    method: 'POST',
    body: JSON.stringify({ features, point_x, point_y }),
  })
  
  setSamplesCollected((prev) => prev + 1)
  
  // 25개 수집하면 다음 포인트로
  if (samplesCollected + 1 >= samplesPerPoint) {
    moveToNextPoint()
  }
}
```

**특징:**
- 개수 기반 (**정확히 25개 샘플/포인트**)
- 시간 제한 없음 (25개 될 때까지 계속)
- 총 5포인트 × 25샘플 = **125개 샘플**

---

## 4. UI/UX 비교

### Pulse 애니메이션

**CLI:**
```python
# 반복적인 sin 함수
radius = 15 + int(15 * abs(np.sin(2 * np.pi * elapsed)))
cv2.circle(canvas, (x, y), radius, (0, 255, 0), -1)
```

**웹:**
```javascript
const pulseRadius = phase === 'pulsing' 
  ? 15 + 15 * Math.abs(Math.sin(Date.now() / 200)) 
  : baseRadius

<motion.div
  animate={{ width: pulseRadius * 2, height: pulseRadius * 2 }}
/>
```

✅ **유사함** (약간의 타이밍 차이만 있음)

### Capture Progress

**CLI:**
```python
# 흰색 arc가 360도 채워짐
t = elapsed / cd_d
ease = t * t * (3 - 2 * t)  # smoothstep
ang = 360 * (1 - ease)
cv2.ellipse(canvas, (x, y), (40, 40), 0, -90, -90 + ang, (255, 255, 255), 4)
```

**웹:**
```javascript
<svg className="progress-ring">
  <motion.circle
    initial={{ pathLength: 0 }}
    animate={{ pathLength: progress }}  // 0 to 1
  />
</svg>
```

✅ **동일한 시각적 효과**

---

## 5. 데이터 수집 통계

| 메트릭           | CLI                   | 웹              |
| ---------------- | --------------------- | --------------- |
| **샘플/포인트**  | ~30 (30fps × 1초)     | 25 (고정)       |
| **총 샘플**      | ~150                  | 125             |
| **수집 시간**    | 2초/포인트 (고정)     | 가변 (25개까지) |
| **총 보정 시간** | ~10초 (5포인트 × 2초) | 가변 (~10-15초) |

---

## 🚨 주요 차이점 및 개선 필요 사항

### 1. ❌ Kalman Filter 미구현

**문제:**
- 실시간 시선 추적에 노이즈 필터링 없음
- 커서가 떨림 (jitter)
- CLI/Qt 데모보다 품질 낮음

**해결 방법:**
```python
# backend/api/main.py에 추가 필요
from eyetrax.filters import KalmanSmoother, make_kalman

class GazeTracker:
    def __init__(self):
        self.gaze_estimator = GazeEstimator(...)
        self.kalman = make_kalman()
        self.smoother = KalmanSmoother(self.kalman)
        self.calibrated = False
    
    async def process_frame(self, frame):
        features, blink = self.gaze_estimator.extract_features(frame)
        if features is not None and not blink:
            gaze = self.gaze_estimator.predict(np.array([features]))[0]
            x, y = map(int, gaze)
            # Kalman smoothing
            x_smooth, y_smooth = self.smoother.step(x, y)
            return x_smooth, y_smooth, blink
```

### 2. ⚠️ 샘플 수집 방식 차이

**현재:**
- 웹: 25개 고정
- CLI: 시간 기반 (~30개)

**권장:**
- 웹도 **시간 기반** 수집으로 변경
- 또는 최소 30개로 증가 (정확도 향상)

### 3. ⚠️ 샘플 품질 검증 없음

**CLI는 있음:**
```python
if ft is not None and not blink:
    feats.append(ft)
```

**웹도 있음:**
```javascript
if (data.has_face && !data.blink && data.features)
```

✅ **동일함**

---

## 결론

### ✅ 동일한 부분
1. 5-point 보정
2. 포인트 순서 및 배치
3. Grid 계산 로직
4. UI 애니메이션 (pulse, progress)
5. 얼굴 감지 조건

### ❌ 다른 부분
1. **Kalman Filter 누락** (중요!)
2. 샘플 수집 방식 (시간 vs 개수)
3. 샘플 개수 (~30 vs 25)

### 🎯 권장 사항
1. **백엔드에 Kalman Filter 추가** (필수)
2. 샘플 수를 30개 이상으로 증가
3. 시간 기반 수집 방식 고려
4. Kalman 튜닝 옵션 제공

