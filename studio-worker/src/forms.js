// Class forms. Students reach them from the Forms button in the chat (/responses) while
// a form is open (form_access, set from /admin). Responses are stored per email in
// form_responses. Edit labels and fields here; the pages, validation and admin view follow.

export const FORMS = {
  'test-1': {
    slug: 'test-1',
    title: 'Test 1A: Independent case analysis',
    intro: 'Giant Burger is considering buying Heavenly Donuts. What would you investigate before advising the CEO?',
    fields: [
      { name: 'answers', label: 'Your analysis without the tool', type: 'textarea', rows: 7, required: true },
      { name: 'questions', label: 'Questions you would ask, one per line', type: 'textarea', rows: 5 },
    ],
  },
  'test-1b': {
    slug: 'test-1b',
    title: 'Test 1B: Practice with Zetesis',
    intro: 'Giant Burger and Heavenly Donuts',
    fields: [
      { name: 'summary', label: 'Conversation summary', type: 'summary' },
    ],
  },
  'test-2': {
    slug: 'test-2',
    title: 'Test 2A: Group interview with Sam',
    intro: 'The case study group interview with Sam. Enter your group\'s answers; we will discuss them in class.',
    fields: [
      { name: 'group', label: 'Your group', type: 'text', required: true, placeholder: 'Group name or number' },
      { name: 'questions', label: 'The questions you asked, one per line', type: 'textarea', rows: 8, required: true },
      { name: 'answers', label: 'Your answers and conclusions', type: 'textarea', rows: 10 },
    ],
  },
  'self-review': {
    slug: 'self-review',
    title: 'Test 2B: Self review',
    intro: 'Please fill this in after class.',
    fields: [
      { name: 'strategy', label: 'a) How would you describe your strategy before and after practice?', type: 'textarea', rows: 7, required: true },
      { name: 'question_origin', label: 'b) How did you come up with the questions you have provided for the final assessment?', type: 'textarea', rows: 7, required: true },
      { name: 'mistakes_self', label: 'c) Of the mistakes discussed in class, which did you make?', type: 'textarea', rows: 6, required: true },
      { name: 'mistakes_peers', label: 'Which mistakes did you notice your peers making in the group interview?', type: 'textarea', rows: 6, required: true },
    ],
  },
  'focus-group': {
    slug: 'focus-group',
    title: 'Focus group sign-up',
    intro: 'Sign up if you would like to join the focus group. We will contact you at the email you joined with.',
    fields: [
      { name: 'consent', label: 'I would like to join the focus group and agree to be contacted about it.', type: 'checkbox', required: true },
      { name: 'note', label: 'Anything we should know (optional)', type: 'textarea', rows: 4 },
    ],
  },
};

export const FORM_ORDER = ['test-1', 'test-1b', 'test-2', 'self-review', 'focus-group'];

const LIMITS = { text: 200, email: 200, textarea: 8000 };

// Returns { ok: true, payload } or { ok: false, error }.
export function validateForm(form, body) {
  const payload = {};
  for (const field of form.fields) {
    if (field.type === 'summary') continue;
    const raw = body?.[field.name];
    if (field.type === 'checkbox') {
      const checked = raw === true || raw === 'on' || raw === 'true';
      if (field.required && !checked) return { ok: false, error: `Please tick: ${field.label}` };
      payload[field.name] = checked;
      continue;
    }
    const value = typeof raw === 'string' ? raw.trim() : '';
    if (field.required && !value) return { ok: false, error: `Please fill in: ${field.label}` };
    const limit = LIMITS[field.type] || 2000;
    if (value.length > limit) return { ok: false, error: `${field.label} is too long (limit ${limit} characters).` };
    if (field.type === 'email' && value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      return { ok: false, error: 'Please enter a valid email address.' };
    }
    payload[field.name] = value;
  }
  return { ok: true, payload };
}
