import { render, screen } from '@testing-library/react';
import { ReadingRecipe, SigningIn } from '@/app/components/editorial/forms';

it('sifts while a recipe is read, and says where from', () => {
  render(<ReadingRecipe host="example.com" />);
  const busy = screen.getByRole('status');
  expect(busy).toHaveTextContent('Reading the recipe.');
  expect(busy).toHaveTextContent('Pulling it from example.com.');
  expect(busy.querySelector('.opening-sieve')).toBeInTheDocument();
  expect(busy.querySelector('img')).not.toBeInTheDocument();
});

it('sifts while someone is signed in', () => {
  render(<SigningIn />);
  const busy = screen.getByRole('status');
  expect(busy).toHaveTextContent('Signing you in.');
  expect(busy.querySelector('.opening-sieve')).toBeInTheDocument();
});
