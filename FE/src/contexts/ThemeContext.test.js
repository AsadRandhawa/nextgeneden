import React from 'react';
import { render, screen } from '@testing-library/react';
import { ThemeProvider, ThemeContext } from './ThemeContext';

test('renders default theme', () => {
    render(
        <ThemeProvider>
            <ThemeContext.Consumer>
                {value => <div>{value.theme}</div>}
            </ThemeContext.Consumer>
        </ThemeProvider>
    );
    expect(screen.getByText(/default theme/i)).toBeInTheDocument();
});