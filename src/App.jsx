import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { useState, useEffect } from 'react'
import OnboardingPage from './pages/OnboardingPage'
import HomePage from './pages/HomePage'
import CalibrationPage from './pages/CalibrationPage'
import SettingsPage from './pages/SettingsPage'

function App() {
    const [isLoggedIn, setIsLoggedIn] = useState(false)
    const [isCalibrated, setIsCalibrated] = useState(false)

    useEffect(() => {
        // Check if user is logged in
        const loggedIn = localStorage.getItem('eyetrax_logged_in') === 'true'
        const username = localStorage.getItem('eyetrax_username')

        setIsLoggedIn(loggedIn)

        // 로그인되어 있으면 해당 사용자의 보정 데이터 확인
        if (loggedIn && username) {
            checkCalibrationStatus(username)
        }
    }, [])

    const checkCalibrationStatus = async (username) => {
        try {
            console.log(`[App] Checking calibration for user: "${username}"`)
            const response = await fetch('/api/calibration/list')
            if (!response.ok) {
                throw new Error(`HTTP error! status: ${response.status}`)
            }
            const data = await response.json()

            console.log(`[App] Available calibration files:`, data.calibrations.map(c => c.name))

            // Check if user-specific calibration file exists
            const userCalibrationFile = `${username}.pkl`
            console.log(`[App] Looking for: "${userCalibrationFile}"`)

            const hasUserCalibration = data.calibrations.some(
                cal => {
                    console.log(`[App] Comparing "${cal.name}" === "${userCalibrationFile}": ${cal.name === userCalibrationFile}`)
                    return cal.name === userCalibrationFile
                }
            )

            setIsCalibrated(hasUserCalibration)
            console.log(`[App] Calibration result for ${username}: ${hasUserCalibration ? '✅ FOUND' : '❌ NOT FOUND'}`)
        } catch (error) {
            console.error('Failed to check calibration status:', error)
            setIsCalibrated(false)
        }
    }

    const handleLogin = async (username) => {
        try {
            console.log(`[App] Logging in user: "${username}"`)

            // Call backend login API
            const response = await fetch('/api/users/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username: username })
            })

            if (!response.ok) {
                throw new Error(`Login failed: ${response.status}`)
            }

            const data = await response.json()
            console.log('[App] Login response:', data)

            // Save to localStorage
            localStorage.setItem('eyetrax_logged_in', 'true')
            localStorage.setItem('eyetrax_username', username)
            setIsLoggedIn(true)

            // Set calibration status from database
            setIsCalibrated(data.has_calibration)
            console.log(`[App] User ${username} calibration status: ${data.has_calibration ? '✅ HAS' : '❌ NO'} calibration`)

        } catch (error) {
            console.error('[App] Login error:', error)
            alert(`로그인 실패: ${error.message}`)
        }
    }

    const handleLogout = () => {
        localStorage.removeItem('eyetrax_logged_in')
        localStorage.removeItem('eyetrax_username')
        setIsLoggedIn(false)
        setIsCalibrated(false)
    }

    const handleCalibrationComplete = () => {
        // 보정 완료 시 홈으로 이동 가능
        setIsCalibrated(true)
    }

    return (
        <BrowserRouter
            future={{
                v7_startTransition: true,
                v7_relativeSplatPath: true,
            }}
        >
            <Routes>
                <Route
                    path="/"
                    element={
                        !isLoggedIn ? (
                            <OnboardingPage onLogin={handleLogin} />
                        ) : !isCalibrated ? (
                            <Navigate to="/calibration" replace />
                        ) : (
                            <Navigate to="/home" replace />
                        )
                    }
                />
                <Route
                    path="/calibration"
                    element={
                        isLoggedIn ? (
                            <CalibrationPage onComplete={handleCalibrationComplete} />
                        ) : (
                            <Navigate to="/" replace />
                        )
                    }
                />
                <Route
                    path="/home"
                    element={
                        isLoggedIn && isCalibrated ? (
                            <HomePage onLogout={handleLogout} />
                        ) : (
                            <Navigate to="/" replace />
                        )
                    }
                />
                <Route
                    path="/settings"
                    element={
                        isLoggedIn ? (
                            <SettingsPage />
                        ) : (
                            <Navigate to="/" replace />
                        )
                    }
                />
            </Routes>
        </BrowserRouter>
    )
}

export default App
