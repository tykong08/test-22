import { motion } from 'framer-motion'
import './GazeCursor.css'

function GazeCursor({ x, y, visible }) {
    if (!visible) return null

    return (
        <motion.div
            className="gaze-cursor"
            animate={{ left: x, top: y }}
            transition={{ type: 'spring', stiffness: 500, damping: 30 }}
        >
            <div className="cursor-ring"></div>
            <div className="cursor-dot"></div>
        </motion.div>
    )
}

export default GazeCursor
