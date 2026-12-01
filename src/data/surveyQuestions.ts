export interface SurveyOption {
  id: string;
  label: string;
}

export interface SurveyQuestion {
  id: string;
  stepNumber: number;
  category: string;
  prompt: string;
  helperText: string;
  type: 'single-choice' | 'rating';
  options: SurveyOption[];
}

export interface SurveyConfig {
  id: string;
  title: string;
  subtitle: string;
  estimatedMinutes: number;
  questions: SurveyQuestion[];
}

export const SURVEY_CONFIG: SurveyConfig = {
  id: 'ai-privacy-pulse-2026',
  title: 'AI Usage & Privacy Survey',
  subtitle: 'Fifteen quick questions on how you use AI tools and how you think about data privacy.',
  estimatedMinutes: 4,
  questions: [
    {
      id: 'q1_ai_frequency',
      stepNumber: 1,
      category: 'Usage Frequency',
      prompt: 'How often do you use AI tools in your daily work or study?',
      helperText: 'Select one option.',
      type: 'single-choice',
      options: [
        { id: 'multiple_daily', label: 'Multiple times a day' },
        { id: 'few_times_week', label: 'A few times a week' },
        { id: 'occasionally', label: 'Occasionally, for specific tasks' },
        { id: 'rarely_never', label: 'Rarely or never' },
      ],
    },
    {
      id: 'q2_primary_use',
      stepNumber: 2,
      category: 'Primary Use Case',
      prompt: 'What do you rely on AI tools for the most?',
      helperText: 'Select one option.',
      type: 'single-choice',
      options: [
        { id: 'coding_debugging', label: 'Writing and debugging code' },
        { id: 'writing_editing', label: 'Drafting, summarizing, or editing text' },
        { id: 'research_learning', label: 'Researching and learning new concepts' },
        { id: 'automation_workflow', label: 'Data analysis or workflow automation' },
      ],
    },
    {
      id: 'q3_tool_count',
      stepNumber: 3,
      category: 'Tool Stack',
      prompt: 'How many different AI tools or assistants do you use in a typical week?',
      helperText: 'Select one option.',
      type: 'single-choice',
      options: [
        { id: 'one_tool', label: 'Just one main tool' },
        { id: 'two_three', label: 'Two to three tools' },
        { id: 'four_plus', label: 'Four or more tools' },
        { id: 'none', label: 'None' },
      ],
    },
    {
      id: 'q4_paid_vs_free',
      stepNumber: 4,
      category: 'Access Tier',
      prompt: 'Which type of AI access do you primarily use?',
      helperText: 'Select one option.',
      type: 'single-choice',
      options: [
        { id: 'free_tier', label: 'Free consumer tiers' },
        { id: 'personal_paid', label: 'Personal paid subscription' },
        { id: 'org_provided', label: 'Provided by my school or workplace' },
        { id: 'open_local', label: 'Open-source or local tools' },
      ],
    },
    {
      id: 'q5_sensitive_data',
      stepNumber: 5,
      category: 'Data Sharing',
      prompt: 'How comfortable are you sharing personal or project data with cloud AI tools?',
      helperText: 'Select one option.',
      type: 'single-choice',
      options: [
        { id: 'very_comfortable', label: 'Comfortable with most data' },
        { id: 'anonymized_only', label: 'Only after removing sensitive details' },
        { id: 'public_only', label: 'Only non-sensitive or public information' },
        { id: 'not_comfortable', label: 'Not comfortable sharing any personal data' },
      ],
    },
    {
      id: 'q6_code_secrets',
      stepNumber: 6,
      category: 'Code & Files',
      prompt: 'Do you ever paste proprietary code, internal notes, or private documents into AI chats?',
      helperText: 'Select one option.',
      type: 'single-choice',
      options: [
        { id: 'yes_regularly', label: 'Yes, regularly' },
        { id: 'yes_redacted', label: 'Yes, but I redact names and keys first' },
        { id: 'rarely', label: 'Rarely, only small snippets' },
        { id: 'never', label: 'Never' },
      ],
    },
    {
      id: 'q7_policy_awareness',
      stepNumber: 7,
      category: 'Privacy Settings',
      prompt: 'Have you checked or changed your AI tools’ data-training and retention settings?',
      helperText: 'Select one option.',
      type: 'single-choice',
      options: [
        { id: 'opted_out', label: 'Yes, I opted out of model training' },
        { id: 'checked_kept', label: 'Yes, I checked them and kept the defaults' },
        { id: 'not_checked', label: 'No, I have not looked at those settings' },
        { id: 'unsure_where', label: 'I am not sure where to find them' },
      ],
    },
    {
      id: 'q8_chat_history',
      stepNumber: 8,
      category: 'Chat Retention',
      prompt: 'How do you manage your AI conversation history?',
      helperText: 'Select one option.',
      type: 'single-choice',
      options: [
        { id: 'keep_all', label: 'I keep all chat history for reference' },
        { id: 'delete_sensitive', label: 'I delete sensitive chats manually' },
        { id: 'temp_incognito', label: 'I use temporary or incognito chats when available' },
        { id: 'auto_delete', label: 'I clear history on a regular schedule' },
      ],
    },
    {
      id: 'q9_model_preference',
      stepNumber: 9,
      category: 'Local vs Cloud',
      prompt: 'Which setup would you prefer for sensitive tasks if quality were equal?',
      helperText: 'Select one option.',
      type: 'single-choice',
      options: [
        { id: 'local_offline', label: 'A model running locally on my own device' },
        { id: 'private_cloud', label: 'A cloud service with zero-data-retention guarantees' },
        { id: 'standard_cloud', label: 'Whichever standard cloud tool is fastest' },
        { id: 'no_preference', label: 'No preference' },
      ],
    },
    {
      id: 'q10_local_experience',
      stepNumber: 10,
      category: 'On-Device AI',
      prompt: 'Have you ever run an AI model locally on your own laptop or phone?',
      helperText: 'Select one option.',
      type: 'single-choice',
      options: [
        { id: 'yes_often', label: 'Yes, I use local models regularly' },
        { id: 'yes_tested', label: 'Yes, I have tried it a few times' },
        { id: 'no_interested', label: 'No, but I would like to try' },
        { id: 'no_not_interested', label: 'No, and I do not plan to' },
      ],
    },
    {
      id: 'q11_verification',
      stepNumber: 11,
      category: 'Output Verification',
      prompt: 'How often do you double-check facts or code generated by AI before using it?',
      helperText: 'Select one option.',
      type: 'single-choice',
      options: [
        { id: 'always', label: 'Always' },
        { id: 'most_times', label: 'Most of the time' },
        { id: 'sometimes', label: 'Only when the task is important' },
        { id: 'rarely', label: 'Rarely' },
      ],
    },
    {
      id: 'q12_disclosure',
      stepNumber: 12,
      category: 'Transparency',
      prompt: 'Do you think people should disclose when work was heavily assisted by AI?',
      helperText: 'Select one option.',
      type: 'single-choice',
      options: [
        { id: 'always_disclose', label: 'Yes, in all cases' },
        { id: 'context_dependent', label: 'Only in academic or formal settings' },
        { id: 'not_necessary', label: 'No, it is just another productivity tool' },
        { id: 'unsure', label: 'Not sure' },
      ],
    },
    {
      id: 'q13_biggest_concern',
      stepNumber: 13,
      category: 'Primary Concern',
      prompt: 'What concerns you most about widespread AI adoption?',
      helperText: 'Select one option.',
      type: 'single-choice',
      options: [
        { id: 'data_privacy', label: 'Personal data collection and surveillance' },
        { id: 'misinformation', label: 'Inaccurate information and hallucinations' },
        { id: 'over_reliance', label: 'Over-reliance and loss of core skills' },
        { id: 'no_major_concern', label: 'I do not have major concerns right now' },
      ],
    },
    {
      id: 'q14_permissions',
      stepNumber: 14,
      category: 'App Integrations',
      prompt: 'How do you feel about AI assistants connecting directly to your email, drive, or calendar?',
      helperText: 'Select one option.',
      type: 'single-choice',
      options: [
        { id: 'already_connected', label: 'I already connect them for convenience' },
        { id: 'read_only', label: 'Only with strict read-only permissions' },
        { id: 'hesitant', label: 'Hesitant unless everything stays local' },
        { id: 'never_connect', label: 'I would never connect personal accounts' },
      ],
    },
    {
      id: 'q15_overall_trust',
      stepNumber: 15,
      category: 'Privacy Trust',
      prompt: 'How much do you trust current AI providers to handle your data responsibly?',
      helperText: 'Select one option.',
      type: 'rating',
      options: [
        { id: 'high_trust', label: 'High trust' },
        { id: 'moderate_trust', label: 'Moderate trust' },
        { id: 'low_trust', label: 'Low trust' },
        { id: 'no_trust', label: 'Very little or no trust' },
      ],
    },
  ],
};
