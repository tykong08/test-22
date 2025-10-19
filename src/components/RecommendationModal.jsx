import { motion } from 'framer-motion'
import { X, Sparkles, TrendingUp, AlertCircle, CheckCircle } from 'lucide-react'
import './RecommendationModal.css'

const PRIORITY_COLORS = {
    5: { bg: 'rgba(239, 68, 68, 0.1)', color: 'var(--danger)', icon: AlertCircle },
    4: { bg: 'rgba(245, 158, 11, 0.1)', color: 'var(--warning)', icon: TrendingUp },
    3: { bg: 'rgba(59, 130, 246, 0.1)', color: 'var(--info)', icon: Sparkles },
    2: { bg: 'rgba(16, 185, 129, 0.1)', color: 'var(--success)', icon: CheckCircle },
    1: { bg: 'rgba(156, 163, 175, 0.1)', color: 'var(--gray-500)', icon: Sparkles },
}

function RecommendationModal({ recommendations, onAccept, onClose }) {
    const topRecommendation = recommendations[0]

    if (!topRecommendation) return null

    const priorityStyle = PRIORITY_COLORS[topRecommendation.priority] || PRIORITY_COLORS[3]
    const PriorityIcon = priorityStyle.icon

    return (
        <motion.div
            className="recommendation-modal-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
        >
            <motion.div
                className="recommendation-modal"
                initial={{ opacity: 0, scale: 0.9, y: 20 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.9, y: 20 }}
                onClick={(e) => e.stopPropagation()}
            >
                {/* Header */}
                <div className="modal-header">
                    <div className="modal-title">
                        <Sparkles size={24} className="title-icon" />
                        <h2>AI 추천</h2>
                    </div>
                    <button className="close-button" onClick={onClose}>
                        <X size={24} />
                    </button>
                </div>

                {/* Main recommendation */}
                <div className="recommendation-content">
                    <div
                        className="priority-badge"
                        style={{
                            background: priorityStyle.bg,
                            color: priorityStyle.color
                        }}
                    >
                        <PriorityIcon size={16} />
                        <span>
                            {topRecommendation.priority === 5 ? '긴급' :
                                topRecommendation.priority === 4 ? '높음' :
                                    topRecommendation.priority === 3 ? '보통' :
                                        topRecommendation.priority === 2 ? '낮음' : '참고'}
                        </span>
                    </div>

                    <h3 className="recommendation-title">{topRecommendation.title}</h3>
                    <p className="recommendation-description">{topRecommendation.description}</p>

                    <div className="recommendation-details">
                        <div className="detail-row">
                            <span className="detail-label">기기</span>
                            <span className="detail-value">{topRecommendation.device_name}</span>
                        </div>
                        <div className="detail-row">
                            <span className="detail-label">이유</span>
                            <span className="detail-value">{topRecommendation.reason}</span>
                        </div>
                    </div>

                    {/* Action buttons */}
                    <div className="modal-actions">
                        <button
                            className="action-button accept"
                            onClick={() => onAccept(topRecommendation)}
                        >
                            <CheckCircle size={20} />
                            적용하기
                        </button>
                        <button
                            className="action-button dismiss"
                            onClick={onClose}
                        >
                            나중에
                        </button>
                    </div>
                </div>

                {/* Other recommendations */}
                {recommendations.length > 1 && (
                    <div className="other-recommendations">
                        <div className="other-header">
                            <span>다른 추천 {recommendations.length - 1}개</span>
                        </div>
                        <div className="other-list">
                            {recommendations.slice(1, 4).map((rec) => {
                                const style = PRIORITY_COLORS[rec.priority] || PRIORITY_COLORS[3]
                                const Icon = style.icon

                                return (
                                    <motion.div
                                        key={rec.id}
                                        className="other-item"
                                        whileHover={{ x: 4 }}
                                        onClick={() => onAccept(rec)}
                                    >
                                        <div
                                            className="other-icon"
                                            style={{
                                                background: style.bg,
                                                color: style.color
                                            }}
                                        >
                                            <Icon size={16} />
                                        </div>
                                        <div className="other-info">
                                            <div className="other-title">{rec.title}</div>
                                            <div className="other-device">{rec.device_name}</div>
                                        </div>
                                    </motion.div>
                                )
                            })}
                        </div>
                    </div>
                )}
            </motion.div>
        </motion.div>
    )
}

export default RecommendationModal
