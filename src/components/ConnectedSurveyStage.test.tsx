import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { ConnectedSurveyStage } from './ConnectedSurveyStage';
import { SURVEY_CONFIG } from '../data/surveyQuestions';

describe('ConnectedSurveyStage', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('renders all configured questions and updates progress on selection', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({ alreadySubmitted: false }),
    } as Response);

    render(<ConnectedSurveyStage config={SURVEY_CONFIG} />);

    await waitFor(() => {
      expect(screen.getByText(SURVEY_CONFIG.questions[0].prompt)).toBeInTheDocument();
    });

    const firstOption = screen.getByText(SURVEY_CONFIG.questions[0].options[0].label);
    fireEvent.click(firstOption);

    expect(screen.getByText('1/15')).toBeInTheDocument();
    expect(screen.getByText('7%')).toBeInTheDocument();
  });

  it('shows already completed state when device is marked as submitted', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({ alreadySubmitted: true }),
    } as Response);

    render(<ConnectedSurveyStage config={SURVEY_CONFIG} />);

    await waitFor(() => {
      expect(screen.getByTestId('already-completed-state')).toBeInTheDocument();
    });
    expect(screen.getByText(/You've already completed this survey/i)).toBeInTheDocument();
  });
});
