import { useState } from 'react'
import { motion } from 'framer-motion'
import { Eye, Sparkles } from 'lucide-react'
import './OnboardingPage.css'

function OnboardingPage({ onLogin }) {
    const [username, setUsername] = useState('kitty')  // 기본값을 kitty로 설정
    const [isLoading, setIsLoading] = useState(false)

    const handleSubmit = async (e) => {
        e.preventDefault()
        if (!username.trim()) return

        setIsLoading(true)

        try {
            // Call parent login handler (which now calls backend API)
            await onLogin(username)
        } catch (error) {
            console.error('Login error:', error)
        } finally {
            setIsLoading(false)
        }
    }

    return (
        <div className="onboarding-page">
            <div className="onboarding-background">
                <div className="gradient-orb orb-1"></div>
                <div className="gradient-orb orb-2"></div>
                <div className="gradient-orb orb-3"></div>
            </div>

            <div className="onboarding-content">
                <motion.div
                    className="onboarding-card"
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.6 }}
                >
                    {/* Logo */}
                    <motion.div
                        className="logo-container"
                        initial={{ scale: 0 }}
                        animate={{ scale: 1 }}
                        transition={{ delay: 0.2, type: 'spring', stiffness: 200 }}
                    >
                        <div className="logo-icon">
                            <Eye size={48} strokeWidth={2} />
                        </div>
                    </motion.div>

                    {/* Title */}
                    <motion.h1
                        className="onboarding-title"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ delay: 0.4 }}
                    >
                        GazeHome
                    </motion.h1>

                    <motion.p
                        className="onboarding-subtitle"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ delay: 0.5 }}
                    >
                        <Sparkles size={16} className="inline-icon" />
                        시선으로 제어하는 스마트한 공간
                    </motion.p>

                    {/* Login Form */}
                    <motion.form
                        className="login-form"
                        onSubmit={handleSubmit}
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ delay: 0.6 }}
                    >
                        <div className="input-group">
                            <input
                                type="text"
                                placeholder="사용자 이름을 입력하세요"
                                value={username}
                                onChange={(e) => setUsername(e.target.value)}
                                className="login-input"
                                disabled={isLoading}
                                autoFocus
                            />
                        </div>

                        <button
                            type="submit"
                            className="login-button"
                            disabled={!username.trim() || isLoading}
                        >
                            {isLoading ? (
                                <>
                                    <span className="loading-spinner"></span>
                                    로그인 중...
                                </>
                            ) : (
                                <>
                                    <Eye size={20} />
                                    시작하기
                                </>
                            )}
                        </button>
                    </motion.form>

                    {/* Features */}
                    <motion.div
                        className="features-list"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ delay: 0.8 }}
                    >
                        <div className="feature-item">
                            <span className="feature-icon">👁️</span>
                            <span>시선 추적 기반 제어</span>
                        </div>
                        <div className="feature-item">
                            <span className="feature-icon">🏠</span>
                            <span>스마트홈 기기 관리</span>
                        </div>
                        <div className="feature-item">
                            <span className="feature-icon">🤖</span>
                            <span>AI 추천 시스템</span>
                        </div>
                    </motion.div>
                </motion.div>

                {/* Footer */}
                <motion.div
                    className="onboarding-footer"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: 1 }}
                >
                    <p>Powered by AIRIS</p>
                </motion.div>
            </div>
        </div>
    )
}

export default OnboardingPage
