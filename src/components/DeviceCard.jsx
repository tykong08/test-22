import { useState, useEffect, useRef } from 'react'
import { motion } from 'framer-motion'
import {
    Power, Wind, Sun, Droplets,
    Thermometer, Fan, Lightbulb
} from 'lucide-react'
import './DeviceCard.css'

const DEVICE_ICONS = {
    air_conditioner: Wind,
    air_purifier: Fan,
    light: Lightbulb,
    thermostat: Thermometer,
}

const DWELL_TIME = 2000 // 2 seconds

function DeviceCard({ device, onControl }) {
    const [isHovering, setIsHovering] = useState(false)
    const [dwellProgress, setDwellProgress] = useState(0)
    const cardRef = useRef(null)
    const hoverStartTimeRef = useRef(null)
    const animationFrameRef = useRef(null)

    useEffect(() => {
        const checkHover = () => {
            if (!cardRef.current) return

            const rect = cardRef.current.getBoundingClientRect()
            const gazeCursor = document.querySelector('.gaze-cursor')

            if (!gazeCursor) {
                animationFrameRef.current = requestAnimationFrame(checkHover)
                return
            }

            const cursorRect = gazeCursor.getBoundingClientRect()
            const cursorX = cursorRect.left + cursorRect.width / 2
            const cursorY = cursorRect.top + cursorRect.height / 2

            const isInside =
                cursorX >= rect.left &&
                cursorX <= rect.right &&
                cursorY >= rect.top &&
                cursorY <= rect.bottom

            if (isInside) {
                if (!isHovering) {
                    setIsHovering(true)
                    hoverStartTimeRef.current = Date.now()
                }

                const elapsed = Date.now() - hoverStartTimeRef.current
                const progress = Math.min(elapsed / DWELL_TIME, 1)
                setDwellProgress(progress)

                if (progress >= 1) {
                    // Trigger action
                    handleToggle()
                    setIsHovering(false)
                    setDwellProgress(0)
                    hoverStartTimeRef.current = null
                }
            } else {
                if (isHovering) {
                    setIsHovering(false)
                    setDwellProgress(0)
                    hoverStartTimeRef.current = null
                }
            }

            animationFrameRef.current = requestAnimationFrame(checkHover)
        }

        animationFrameRef.current = requestAnimationFrame(checkHover)

        return () => {
            if (animationFrameRef.current) {
                cancelAnimationFrame(animationFrameRef.current)
            }
        }
    }, [isHovering])

    const handleToggle = () => {
        onControl(device.id, 'toggle')
    }

    const Icon = DEVICE_ICONS[device.type] || Power
    const isOn = device.state === 'on'

    return (
        <motion.div
            ref={cardRef}
            className={`device-card ${isOn ? 'on' : 'off'} ${isHovering ? 'hovering' : ''}`}
            whileHover={{ y: -4 }}
            transition={{ duration: 0.2 }}
        >
            {/* Hover progress ring */}
            {isHovering && (
                <svg className="hover-progress-ring" viewBox="0 0 100 100">
                    <circle
                        cx="50"
                        cy="50"
                        r="48"
                        fill="none"
                        stroke="rgba(102, 126, 234, 0.2)"
                        strokeWidth="4"
                    />
                    <motion.circle
                        cx="50"
                        cy="50"
                        r="48"
                        fill="none"
                        stroke="var(--primary)"
                        strokeWidth="4"
                        strokeLinecap="round"
                        initial={{ pathLength: 0 }}
                        animate={{ pathLength: dwellProgress }}
                        style={{
                            transform: 'rotate(-90deg)',
                            transformOrigin: '50% 50%',
                        }}
                    />
                </svg>
            )}

            <div className="device-header">
                <div className={`device-icon ${isOn ? 'active' : ''}`}>
                    <Icon size={24} />
                </div>
                <div className={`device-status ${isOn ? 'on' : 'off'}`}>
                    {isOn ? 'ON' : 'OFF'}
                </div>
            </div>

            <div className="device-info">
                <h3 className="device-name">{device.name}</h3>
                <p className="device-room">{device.room}</p>
            </div>

            <div className="device-metadata">
                {device.metadata.current_temp && (
                    <div className="metadata-item">
                        <Thermometer size={16} />
                        <span>{device.metadata.current_temp}°C</span>
                    </div>
                )}
                {device.metadata.target_temp && (
                    <div className="metadata-item">
                        <Sun size={16} />
                        <span>목표: {device.metadata.target_temp}°C</span>
                    </div>
                )}
                {device.metadata.mode && (
                    <div className="metadata-item">
                        <Wind size={16} />
                        <span>{device.metadata.mode}</span>
                    </div>
                )}
                {device.metadata.brightness !== undefined && (
                    <div className="metadata-item">
                        <Lightbulb size={16} />
                        <span>{device.metadata.brightness}%</span>
                    </div>
                )}
                {device.metadata.pm25 !== undefined && (
                    <div className="metadata-item">
                        <Droplets size={16} />
                        <span>PM2.5: {device.metadata.pm25}μg/m³</span>
                    </div>
                )}
            </div>

            <div className="device-controls">
                <button
                    className={`control-button ${isOn ? 'on' : 'off'}`}
                    onClick={handleToggle}
                >
                    <Power size={18} />
                    {isOn ? '끄기' : '켜기'}
                </button>
            </div>

            {isHovering && (
                <div className="dwell-indicator">
                    <span>2초간 응시하여 토글</span>
                    <div className="dwell-bar">
                        <motion.div
                            className="dwell-fill"
                            initial={{ width: 0 }}
                            animate={{ width: `${dwellProgress * 100}%` }}
                        />
                    </div>
                </div>
            )}
        </motion.div>
    )
}

export default DeviceCard
