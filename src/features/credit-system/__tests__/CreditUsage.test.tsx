import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { BudgetCell, BudgetSummary, usedPercent } from '../components/CreditUsage';

const figures = { budgetCredits: '2400.00000000', usedCredits: '600.00000000', remainingCredits: '1800.00000000', budgetUsd: '2.000000', usedUsd: '0.500000', remainingUsd: '1.500000', creditsPerUsd: '1200.0000' };

describe('credit usage figures', () => {
  it('shows budget, spent and left with the rate behind the dollars', () => {
    render(<BudgetSummary figures={figures} />);
    expect(screen.getByText('$2')).toBeTruthy();
    expect(screen.getByText('$0.5')).toBeTruthy();
    expect(screen.getByText('$1.5')).toBeTruthy();
    expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('25');
    expect(screen.getByText(/1,200.*credits = \$1/)).toBeTruthy();
  });

  it('never shows an unknown dollar figure as zero', () => {
    render(<BudgetCell figures={{ ...figures, budgetUsd: null, usedUsd: null, creditsPerUsd: null }} />);
    expect(screen.getByText(/Not available of Not available/)).toBeTruthy();
  });

  it('keeps the bar between 0 and 100 and empty for no budget', () => {
    expect(usedPercent({ ...figures, budgetCredits: '0', usedCredits: '0' })).toBe(0);
    expect(usedPercent({ ...figures, usedCredits: '5000' })).toBe(100);
  });
});
