import React from 'react';

const isDev = import.meta.env.DEV;

/**
 * Error Boundary – catches React render errors and shows a safe fallback.
 * Error details and stack are shown only in development.
 */
class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null, errorInfo: null, errorId: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true };
  }

  componentDidCatch(error, errorInfo) {
    this.setState({
      error,
      errorInfo,
      errorId: `e${Date.now().toString(36)}`,
    });
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          style={{
            padding: '24px',
            textAlign: 'center',
            fontFamily: 'system-ui, sans-serif',
            maxWidth: '480px',
            margin: '40px auto',
          }}
        >
          <h2 style={{ color: '#dc2626', marginBottom: '8px' }}>Something went wrong</h2>
          <p style={{ color: '#64748b', marginTop: '8px' }}>
            An unexpected error occurred. Please try reloading the page.
          </p>
          {!isDev && this.state.errorId && (
            <p style={{ fontSize: '12px', color: '#94a3b8', marginTop: '12px' }}>
              Reference: {this.state.errorId}
            </p>
          )}
          {isDev && (
            <details style={{
              marginTop: '20px',
              textAlign: 'left',
              background: '#f3f4f6',
              padding: '15px',
              borderRadius: '8px',
              maxWidth: '800px',
              margin: '20px auto'
            }}>
              <summary style={{ cursor: 'pointer', fontWeight: 'bold' }}>
                Error Details (Dev Only)
              </summary>
              <pre style={{
                marginTop: '10px',
                overflow: 'auto',
                fontSize: '12px',
                color: '#dc2626'
              }}>
                {this.state.error && this.state.error.toString()}
                <br />
                {this.state.errorInfo?.componentStack}
              </pre>
            </details>
          )}
          <button
            onClick={() => window.location.reload()}
            style={{
              marginTop: '20px',
              padding: '10px 20px',
              background: '#3b82f6',
              color: 'white',
              border: 'none',
              borderRadius: '6px',
              cursor: 'pointer',
              fontSize: '16px'
            }}
          >
            Reload Page
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
