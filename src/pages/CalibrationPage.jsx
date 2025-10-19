import { useState, useEffect, useRef } from 'react'
import React from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Eye, CheckCircle, AlertCircle } from 'lucide-react'
import './CalibrationPage.css'

function CalibrationPage({ onComplete }) {
    const [status, setStatus] = useState('init') // init, ready, calibrating, completed, error
    const [sessionId, setSessionId] = useState(null)
    const [points, setPoints] = useState([])
    const [currentPointIndex, setCurrentPointIndex] = useState(0)
    const [samplesCollected, setSamplesCollected] = useState(0)
    const [phase, setPhase] = useState('waiting') // waiting, pulsing, capturing
    const [hasFace, setHasFace] = useState(false)
    const [message, setMessage] = useState('보정을 시작하려면 준비 버튼을 누르세요')

    const wsRef = useRef(null)
    const canvasRef = useRef(null)
    const captureTimerRef = useRef(null)
    const phaseRef = useRef('waiting')
    const sessionIdRef = useRef(null)
    const currentPointIndexRef = useRef(0)
    const pointsRef = useRef([]) // Store points in ref to avoid stale closure
    const samplesBufferRef = useRef({}) // Local buffer for samples
    const samplesPerPoint = 25
    const captureTimeSeconds = 2.5 // Increased from 1.0 to allow more samples

    useEffect(() => {
        return () => {
            if (wsRef.current) {
                wsRef.current.close()
            }
            if (captureTimerRef.current) {
                clearTimeout(captureTimerRef.current)
            }
        }
    }, [])

    const startCalibration = async () => {
        try {
            setStatus('ready')
            setMessage('보정 세션을 시작하는 중...')

            // Start calibration session
            const response = await fetch('/api/calibration/start', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    method: 'nine_point',
                    screen_width: window.screen.width,
                    screen_height: window.screen.height,
                }),
            })

            if (!response.ok) {
                const errorText = await response.text()
                throw new Error(`HTTP error! status: ${response.status}, body: ${errorText}`)
            }

            const data = await response.json()
            setSessionId(data.session_id)
            sessionIdRef.current = data.session_id
            setPoints(data.points)
            pointsRef.current = data.points // Store in ref too!

            console.log('[CalibrationPage] Calibration started with points:', data.points)

            // Connect to feature stream
            connectWebSocket()

            setStatus('calibrating')
            setPhase('pulsing')
            phaseRef.current = 'pulsing'
            setCurrentPointIndex(0)
            currentPointIndexRef.current = 0
            setMessage('첫 번째 점을 응시하세요')

            // Start pulse animation
            startPulseAnimation()

        } catch (error) {
            console.error('Failed to start calibration:', error)
            setStatus('error')
            setMessage('보정 시작 실패: ' + error.message)
        }
    }

    const connectWebSocket = () => {
        const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
        const ws = new WebSocket(`${protocol}//${window.location.host}/ws/features`)

        ws.onopen = () => {
            console.log('WebSocket connected')
        }

        ws.onmessage = (event) => {
            const data = JSON.parse(event.data)

            console.log('[CalibrationPage] WebSocket message:', data.type, {
                has_face: data.has_face,
                blink: data.blink,
                has_features: !!data.features,
                phase: phaseRef.current
            })

            if (data.type === 'features') {
                setHasFace(data.has_face && !data.blink)

                // Collect samples during capture phase (use ref for latest value)
                if (phaseRef.current === 'capturing' && data.has_face && !data.blink && data.features) {
                    console.log('[CalibrationPage] Collecting sample...')
                    collectSample(data.features)
                }
            }
        }

        ws.onerror = (error) => {
            console.error('WebSocket error:', error)
        }

        ws.onclose = () => {
            console.log('WebSocket disconnected')
        }

        wsRef.current = ws
    }

    const startPulseAnimation = () => {
        setPhase('pulsing')
        phaseRef.current = 'pulsing'
        setSamplesCollected(0)

        // Pulse for 1 second, then start capturing
        setTimeout(() => {
            setPhase('capturing')
            phaseRef.current = 'capturing'

            // Auto-advance after capture time (like demo.py)
            captureTimerRef.current = setTimeout(() => {
                moveToNextPoint()
            }, captureTimeSeconds * 1000)
        }, 1000)
    }

    const collectSample = (features) => {
        // Use refs to get latest values
        const idx = currentPointIndexRef.current
        const pts = pointsRef.current

        if (phaseRef.current !== 'capturing' || !pts[idx]) {
            console.log('[CalibrationPage] Not collecting:', {
                phase: phaseRef.current,
                hasPoint: !!pts[idx],
                idx: idx,
                totalPoints: pts.length
            })
            return
        }

        const currentPoint = pts[idx]

        // Store in local buffer (like qt_demo.py)
        if (!samplesBufferRef.current[idx]) {
            samplesBufferRef.current[idx] = []
        }

        // Limit samples per point
        if (samplesBufferRef.current[idx].length >= samplesPerPoint) {
            return
        }

        samplesBufferRef.current[idx].push({
            features: features,
            point_x: currentPoint.x,
            point_y: currentPoint.y,
        })

        const count = samplesBufferRef.current[idx].length
        console.log(`[CalibrationPage] Sample ${count} collected for point ${idx}`)

        // Update UI counter
        setSamplesCollected(count)
    }

    const moveToNextPoint = async () => {
        // IMMEDIATELY stop collecting samples
        setPhase('moving')
        phaseRef.current = 'moving'

        // Clear any existing timer
        if (captureTimerRef.current) {
            clearTimeout(captureTimerRef.current)
            captureTimerRef.current = null
        }

        const sid = sessionIdRef.current
        const idx = currentPointIndexRef.current

        // Check if we're in tuning mode (no session ID)
        if (!sid || status === 'tuning') {
            // Tuning mode - just move to next point locally
            const samples = samplesBufferRef.current[idx] || []
            console.log(`[Tuning] Collected ${samples.length} samples for point ${idx}`)

            const newIdx = idx + 1
            if (newIdx < pointsRef.current.length) {
                // Move to next tuning point
                setCurrentPointIndex(newIdx)
                currentPointIndexRef.current = newIdx
                setSamplesCollected(0)
                startPulseAnimation()
                setMessage(`파인튜닝: 포인트 ${newIdx + 1} / ${pointsRef.current.length}`)
            } else {
                // Tuning complete
                console.log('[CalibrationPage] Kalman tuning completed')
                finishCalibration()
            }
            return
        }

        // Normal calibration mode
        if (!sid) {
            console.error('No session ID available')
            return
        }

        // Send all buffered samples for this point
        const samples = samplesBufferRef.current[idx] || []
        console.log(`Sending ${samples.length} samples for point ${idx}`)

        if (samples.length < 3) {
            console.warn(`Only ${samples.length} samples collected for point ${idx}, retrying...`)
            // Give more time if not enough samples
            captureTimerRef.current = setTimeout(() => {
                moveToNextPoint()
            }, 1000)
            return
        }

        // Send all samples at once
        try {
            for (const sample of samples) {
                await fetch('/api/calibration/collect', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        session_id: sid,
                        features: sample.features,
                        point_x: sample.point_x,
                        point_y: sample.point_y,
                    }),
                })
            }
        } catch (error) {
            console.error('Failed to send samples:', error)
        }

        try {
            const response = await fetch(`/api/calibration/next-point?session_id=${sid}`, {
                method: 'POST',
            })

            const data = await response.json()

            if (data.has_next) {
                const newIdx = idx + 1
                setCurrentPointIndex(newIdx)
                currentPointIndexRef.current = newIdx
                setSamplesCollected(0)
                startPulseAnimation()
                setMessage(`포인트 ${newIdx + 1} / ${pointsRef.current.length}`)
            } else {
                // All points collected
                if (status === 'tuning') {
                    // Tuning complete, finish calibration
                    console.log('[CalibrationPage] Kalman tuning completed')
                    finishCalibration()
                } else {
                    // Normal calibration complete, move to training
                    completeCalibration()
                }
            }

        } catch (error) {
            console.error('Failed to move to next point:', error)
        }
    }

    const completeCalibration = async () => {
        const sid = sessionIdRef.current

        if (!sid) {
            console.error('No session ID for completion')
            return
        }

        try {
            setStatus('training')
            setMessage('모델 학습 중...')

            // Get username from localStorage
            const username = localStorage.getItem('eyetrax_username') || 'default'

            const response = await fetch('/api/calibration/complete', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    session_id: sid,
                    username: username,  // 사용자 이름 전달
                }),
            })

            const result = await response.json()

            if (result.success) {
                // Start Kalman filter tuning (웹 UI 기반)
                setStatus('tuning')
                setMessage('Kalman 필터 파인튜닝 중...')

                await startKalmanTuning()

            } else {
                setStatus('error')
                setMessage(`보정 실패: ${result.message}`)
            }

        } catch (error) {
            console.error('Failed to complete calibration:', error)
            setStatus('error')
            setMessage('보정 완료 실패')
        }
    }

    const startKalmanTuning = async () => {
        try {
            console.log('[CalibrationPage] Starting Kalman tuning in Web UI...')

            // Generate 3 tuning points (similar to kalman.py)
            const screenWidth = window.screen.width
            const screenHeight = window.screen.height

            const tuningPoints = [
                { x: screenWidth / 2, y: screenHeight / 4, index: 0 },      // top center
                { x: screenWidth / 4, y: 3 * screenHeight / 4, index: 1 },   // bottom left
                { x: 3 * screenWidth / 4, y: 3 * screenHeight / 4, index: 2 } // bottom right
            ]

            setPoints(tuningPoints)
            pointsRef.current = tuningPoints
            setCurrentPointIndex(0)
            currentPointIndexRef.current = 0
            setSamplesCollected(0)
            samplesBufferRef.current = {}

            // Start with first tuning point
            startPulseAnimation()
            setMessage('파인튜닝: 포인트를 주시하세요')

        } catch (error) {
            console.error('[CalibrationPage] Kalman tuning error:', error)
            // Skip tuning and go to completion
            finishCalibration()
        }
    }

    const finishCalibration = () => {
        setStatus('completed')
        setMessage('보정 완료!')

        // Close WebSocket
        if (wsRef.current) {
            wsRef.current.close()
        }

        // Navigate to home after 2 seconds
        setTimeout(() => {
            onComplete()
        }, 2000)
    }

    const tuneKalmanFilter = async () => {
        // This function is no longer needed, but keeping for compatibility
        console.log('[CalibrationPage] Kalman tuning handled in Web UI')
    }

    const currentPoint = points[currentPointIndex]

    return (
        <div className="calibration-page">
            <AnimatePresence mode="wait">
                {status === 'init' && (
                    <motion.div
                        className="calibration-intro"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                    >
                        <div className="intro-content">
                            <div className="intro-icon">
                                <Eye size={64} />
                            </div>
                            <h1>시선 보정</h1>
                            <p>정확한 시선 추적을 위해 보정이 필요합니다.</p>
                            <ul className="calibration-steps">
                                <li>화면에 표시되는 9개의 점을 응시합니다</li>
                                <li>각 점마다 2-3초간 응시해주세요</li>
                                <li>얼굴을 움직이지 마세요</li>
                                <li>깜빡임은 자연스럽게 해도 됩니다</li>
                            </ul>
                            <button className="start-button" onClick={startCalibration}>
                                <Eye size={20} />
                                보정 시작
                            </button>
                        </div>
                    </motion.div>
                )}

                {(status === 'calibrating' || status === 'ready') && currentPoint && (
                    <motion.div
                        className="calibration-canvas"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                    >
                        {/* Calibration point */}
                        <CalibrationPoint
                            x={currentPoint.x}
                            y={currentPoint.y}
                            phase={phase}
                            progress={samplesCollected / samplesPerPoint}
                            hasFace={hasFace}
                        />

                        {/* Status bar */}
                        <div className="calibration-status-bar">
                            <div className="status-info">
                                <div className={`face-indicator ${hasFace ? 'active' : ''}`}>
                                    {hasFace ? '얼굴 인식됨' : '얼굴을 인식하는 중...'}
                                </div>
                                <div className="point-counter">
                                    포인트 {currentPointIndex + 1} / {points.length}
                                </div>
                            </div>
                            <div className="progress-bar">
                                <motion.div
                                    className="progress-fill"
                                    initial={{ width: 0 }}
                                    animate={{ width: `${(samplesCollected / samplesPerPoint) * 100}%` }}
                                />
                            </div>
                            <div className="message">{message}</div>
                        </div>
                    </motion.div>
                )}

                {status === 'training' && (
                    <motion.div
                        className="calibration-status"
                        initial={{ opacity: 0, scale: 0.9 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0 }}
                    >
                        <div className="status-icon">
                            <div className="loading-spinner"></div>
                        </div>
                        <h2>모델 학습 중...</h2>
                        <p>잠시만 기다려주세요</p>
                    </motion.div>
                )}

                {status === 'completed' && (
                    <motion.div
                        className="calibration-status success"
                        initial={{ opacity: 0, scale: 0.9 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0 }}
                    >
                        <motion.div
                            className="status-icon"
                            initial={{ scale: 0 }}
                            animate={{ scale: 1 }}
                            transition={{ delay: 0.2, type: 'spring', stiffness: 200 }}
                        >
                            <CheckCircle size={64} />
                        </motion.div>
                        <h2>보정 완료!</h2>
                        <p>이제 시선 추적을 사용할 수 있습니다</p>
                    </motion.div>
                )}

                {status === 'error' && (
                    <motion.div
                        className="calibration-status error"
                        initial={{ opacity: 0, scale: 0.9 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0 }}
                    >
                        <div className="status-icon">
                            <AlertCircle size={64} />
                        </div>
                        <h2>보정 실패</h2>
                        <p>{message}</p>
                        <button className="retry-button" onClick={startCalibration}>
                            다시 시도
                        </button>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    )
}

function CalibrationPoint({ x, y, phase, progress, hasFace }) {
    const baseRadius = 20
    const pulseRadius = phase === 'pulsing' ? 15 + 15 * Math.abs(Math.sin(Date.now() / 200)) : baseRadius

    // For capturing phase, show time-based progress instead of sample count
    const [captureProgress, setCaptureProgress] = React.useState(0)

    React.useEffect(() => {
        if (phase === 'capturing') {
            const startTime = Date.now()
            const duration = 1000 // 1 second

            const interval = setInterval(() => {
                const elapsed = Date.now() - startTime
                const prog = Math.min(elapsed / duration, 1.0)
                setCaptureProgress(prog)

                if (prog >= 1.0) {
                    clearInterval(interval)
                }
            }, 16) // ~60fps

            return () => clearInterval(interval)
        } else {
            setCaptureProgress(0)
        }
    }, [phase])

    return (
        <div
            className="calibration-point-container"
            style={{
                left: x,
                top: y,
                transform: 'translate(-50%, -50%)'  // Center the point on x,y coordinates
            }}
        >
            {/* Pulsing circle */}
            <motion.div
                className={`calibration-circle ${hasFace ? 'has-face' : ''}`}
                animate={{
                    width: pulseRadius * 2,
                    height: pulseRadius * 2,
                }}
                transition={{ duration: 0.1 }}
            />

            {/* Progress ring */}
            {phase === 'capturing' && (
                <svg className="progress-ring" width="100" height="100">
                    <circle
                        cx="50"
                        cy="50"
                        r="45"
                        fill="none"
                        stroke="rgba(255, 255, 255, 0.3)"
                        strokeWidth="4"
                    />
                    <motion.circle
                        cx="50"
                        cy="50"
                        r="45"
                        fill="none"
                        stroke="white"
                        strokeWidth="4"
                        strokeLinecap="round"
                        initial={{ pathLength: 0 }}
                        animate={{ pathLength: captureProgress }}
                        style={{
                            transform: 'rotate(-90deg)',
                            transformOrigin: '50% 50%',
                        }}
                    />
                </svg>
            )}
        </div>
    )
}

export default CalibrationPage
