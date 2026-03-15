module.exports = {
    devServer: {
        headers: {
            'Content-Security-Policy': "frame-ancestors 'self' http://localhost:3000",
            'X-Frame-Options': 'ALLOWALL'
        }
    }
};