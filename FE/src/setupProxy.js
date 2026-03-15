module.exports = function(app) {
    app.use((req, res, next) => {
        res.setHeader(
            'Content-Security-Policy',
            "frame-ancestors 'self' http://localhost:3000"
        );
        next();
    });
};