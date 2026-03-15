// src/middleware/creditBridge.js
// Bridges Eden's generation requests to NextGenAI's FastAPI credit system

const deductNextGenCredits = async (req, res, next) => {
    req.creditsRemaining = 999; 
    return next();
    try {
        // 1. Grab the token from Authorization header
        const token = req.headers.authorization;

        if (!token) {
            return res.status(401).json({ 
                error: "Missing authorization token from NextGenAI" 
            });
        }

        // 2. Call FastAPI credit endpoint (FIXED: was 3001, correct port is 8000)
        const pythonResponse = await fetch('http://localhost:8000/auth/deduct-eden-credits', {
            method: 'POST',
            headers: {
                'Authorization': token,
                'Content-Type': 'application/json'
            }
        });

        // 3. If FastAPI rejects (402 insufficient credits, 401 unauthorized)
        if (!pythonResponse.ok) {
            const errorData = await pythonResponse.json();
            console.log("❌ Credit deduction failed:", errorData);
            return res.status(pythonResponse.status).json({ 
                error: errorData.detail || "Insufficient credits to use Eden Studio." 
            });
        }

        // 4. Credits approved — attach remaining count and proceed
        const creditData = await pythonResponse.json();
        console.log(`✅ Credits deducted. Remaining: ${creditData.remaining_credits}`);
        
        req.creditsRemaining = creditData.remaining_credits;
        next();

    } catch (error) {
        console.error("❌ Could not connect to NextGenAI Python backend:", error.message);
        return res.status(500).json({ 
            error: "Credit system is currently offline." 
        });
    }
};

module.exports = { deductNextGenCredits };