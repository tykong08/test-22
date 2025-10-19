import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
    Eye, LogOut, Settings, Sparkles,
    X, Bell, TrendingUp, User
} from 'lucide-react'
import GazeCursor from '../components/GazeCursor'
import DeviceCard from '../components/DeviceCard'
import RecommendationModal from '../components/RecommendationModal'
import './HomePage.css'

function HomePage({ onLogout }) {
    const [devices, setDevices] = useState([])
    const [recommendations, setRecommendations] = useState([])
    const [showRecommendations, setShowRecommendations] = useState(false)
    const [gazePosition, setGazePosition] = useState({ x: 0, y: 0 })
    const [isConnected, setIsConnected] = useState(false)
    const [username, setUsername] = useState('')

    useEffect(() => {
        const storedUsername = localStorage.getItem('eyetrax_username') || '사용자'
        setUsername(storedUsername)

        loadDevices()
        loadRecommendations()
        connectGazeStream()

        // Show recommendations periodically
        const interval = setInterval(() => {
            loadRecommendations()
            setShowRecommendations(true)
        }, 30000) // Every 30 seconds

        return () => {
            clearInterval(interval)
        }
    }, [])

    const loadDevices = async () => {
        try {
            const response = await fetch('/api/devices')
            const data = await response.json()
            setDevices(data)
        } catch (error) {
            console.error('Failed to load devices:', error)
        }
    }

    const loadRecommendations = async () => {
        try {
            const response = await fetch('/api/recommendations')
            const data = await response.json()
            setRecommendations(data)
        } catch (error) {
            console.error('Failed to load recommendations:', error)
        }
    }

    const connectGazeStream = () => {
        const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
        const ws = new WebSocket(`${protocol}//${window.location.host}/ws/gaze`)

        ws.onopen = () => {
            console.log('Gaze stream connected')
            setIsConnected(true)
        }

        ws.onmessage = (event) => {
            const data = JSON.parse(event.data)

            if (data.type === 'gaze_update' && data.gaze) {
                setGazePosition({ x: data.gaze[0], y: data.gaze[1] })
            }
        }

        ws.onerror = (error) => {
            console.error('WebSocket error:', error)
            setIsConnected(false)
        }

        ws.onclose = () => {
            console.log('WebSocket disconnected')
            setIsConnected(false)
            // Reconnect after 3 seconds
            setTimeout(connectGazeStream, 3000)
        }
    }

    const handleDeviceControl = async (deviceId, action, params = {}) => {
        try {
            const response = await fetch(`/api/devices/${deviceId}/control`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action, params }),
            })

            const result = await response.json()

            if (result.success) {
                await loadDevices()
            }
        } catch (error) {
            console.error('Failed to control device:', error)
        }
    }

    const handleRecommendationAccept = async (recommendation) => {
        // Apply recommendation
        await handleDeviceControl(
            recommendation.device_id,
            recommendation.action,
            recommendation.params
        )

        // Submit feedback
        try {
            await fetch('/api/recommendations/feedback', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    recommendation_id: recommendation.id,
                    accepted: true,
                    rating: 5,
                }),
            })
        } catch (error) {
            console.error('Failed to submit feedback:', error)
        }

        setShowRecommendations(false)
    }

    return (
        <div className="home-page">
            {/* Gaze cursor */}
            <GazeCursor x={gazePosition.x} y={gazePosition.y} visible={isConnected} />

            {/* Header */}
            <header className="home-header">
                <div className="container">
                    <div className="header-content">
                        <div className="header-left">
                            <div className="logo">
                                <Eye size={32} />
                                <span>GazeHome</span>
                            </div>
                            <div className={`connection-status ${isConnected ? 'connected' : 'disconnected'}`}>
                                <div className="status-dot"></div>
                                {isConnected ? '시선 추적 중' : '연결 끊김'}
                            </div>
                        </div>

                        <div className="header-right">
                            <button
                                className="notification-button"
                                onClick={() => setShowRecommendations(true)}
                            >
                                <Bell size={20} />
                                {recommendations.length > 0 && (
                                    <span className="notification-badge">{recommendations.length}</span>
                                )}
                            </button>

                            <div className="user-menu">
                                <User size={20} />
                                <span>{username}</span>
                            </div>

                            <button className="icon-button" onClick={() => window.location.href = '/settings'} title="설정">
                                <Settings size={20} />
                            </button>

                            <button className="icon-button" onClick={onLogout}>
                                <LogOut size={20} />
                            </button>
                        </div>
                    </div>
                </div>
            </header>

            {/* Main content */}
            <main className="home-main">
                <div className="container">
                    {/* Welcome section */}
                    <motion.div
                        className="welcome-section"
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                    >
                        <h1>안녕하세요, {username}님! 👋</h1>
                        <p>시선으로 스마트홈을 제어해보세요</p>
                    </motion.div>

                    {/* Devices grid */}
                    <motion.div
                        className="devices-section"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ delay: 0.2 }}
                    >
                        <div className="section-header">
                            <h2>기기 목록</h2>
                            <span className="device-count">{devices.length}개 기기</span>
                        </div>

                        <div className="devices-grid">
                            {devices.map((device, index) => (
                                <motion.div
                                    key={device.id}
                                    initial={{ opacity: 0, y: 20 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ delay: 0.1 * index }}
                                >
                                    <DeviceCard
                                        device={device}
                                        onControl={handleDeviceControl}
                                    />
                                </motion.div>
                            ))}
                        </div>
                    </motion.div>
                </div>
            </main>

            {/* Recommendation modal */}
            <AnimatePresence>
                {showRecommendations && recommendations.length > 0 && (
                    <RecommendationModal
                        recommendations={recommendations}
                        onAccept={handleRecommendationAccept}
                        onClose={() => setShowRecommendations(false)}
                    />
                )}
            </AnimatePresence>
        </div>
    )
}

export default HomePage
