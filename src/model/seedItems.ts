import type { AssessmentItem } from './types';

/** Approved starter decks for the two assessment-backed seed stars, so the
 *  encounter is usable (and testable) before any LLM drafting happens. */
export const SEED_ITEMS: AssessmentItem[] = [
  {
    id: 'item-bp-1',
    bodyId: 'ml-backprop',
    type: 'flashcard',
    prompt: 'In backpropagation, what quantity flows backwards through the network?',
    answer: 'Gradients of the loss with respect to each parameter (computed via the chain rule).',
    source: 'manual',
    status: 'approved',
    history: [],
  },
  {
    id: 'item-bp-2',
    bodyId: 'ml-backprop',
    type: 'quiz',
    prompt: 'Why is backpropagation efficient compared to computing each parameter gradient independently?',
    answer: 'It reuses intermediate gradients via reverse-mode automatic differentiation',
    options: [
      'It reuses intermediate gradients via reverse-mode automatic differentiation',
      'It approximates gradients with finite differences',
      'It only updates the final layer',
      'It parallelizes across GPUs',
    ],
    source: 'manual',
    status: 'approved',
    history: [],
  },
  {
    id: 'item-bp-3',
    bodyId: 'ml-backprop',
    type: 'flashcard',
    prompt: 'What problem do vanishing gradients cause during backpropagation?',
    answer: 'Early layers receive near-zero gradient signal and stop learning.',
    source: 'manual',
    status: 'approved',
    history: [],
  },
  {
    id: 'item-mail-1',
    bodyId: 'ck-maillard',
    type: 'quiz',
    prompt: 'The Maillard reaction occurs between which two reactants?',
    answer: 'Amino acids and reducing sugars',
    options: ['Amino acids and reducing sugars', 'Fats and oxygen', 'Water and starch', 'Proteins and salt'],
    source: 'manual',
    status: 'approved',
    history: [],
  },
  {
    id: 'item-mail-2',
    bodyId: 'ck-maillard',
    type: 'flashcard',
    prompt: 'Roughly what surface temperature does the Maillard reaction need, and why does wet food resist browning?',
    answer: 'About 140–165°C; surface water holds the temperature near 100°C until it evaporates.',
    source: 'manual',
    status: 'approved',
    history: [],
  },
];
