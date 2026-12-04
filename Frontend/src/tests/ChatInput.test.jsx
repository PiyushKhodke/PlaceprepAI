import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import ChatInput from '../pages/Chat/components/ChatInput';

describe('ChatInput Component', () => {
  it('renders input with default placeholder and send button', () => {
    render(
      <ChatInput
        value=""
        onChange={vi.fn()}
        onSend={vi.fn()}
        isGenerating={false}
      />
    );

    const textarea = screen.getByPlaceholderText(/Ask a placement question/i);
    expect(textarea).toBeInTheDocument();
    const sendBtn = screen.getByRole('button', { name: /Send message/i });
    expect(sendBtn).toBeDisabled();
  });

  it('triggers onChange when user types', () => {
    const handleChange = vi.fn();
    render(
      <ChatInput
        value=""
        onChange={handleChange}
        onSend={vi.fn()}
        isGenerating={false}
      />
    );

    const textarea = screen.getByRole('textbox');
    fireEvent.change(textarea, { target: { value: 'Explain virtual memory' } });
    expect(handleChange).toHaveBeenCalledWith('Explain virtual memory');
  });

  it('triggers onSend when Enter is pressed without Shift', () => {
    const handleSend = vi.fn();
    render(
      <ChatInput
        value="What is ACID?"
        onChange={vi.fn()}
        onSend={handleSend}
        isGenerating={false}
      />
    );

    const textarea = screen.getByRole('textbox');
    fireEvent.keyDown(textarea, { key: 'Enter', shiftKey: false });
    expect(handleSend).toHaveBeenCalledTimes(1);
  });

  it('does NOT trigger onSend on Shift+Enter', () => {
    const handleSend = vi.fn();
    render(
      <ChatInput
        value="What is ACID?"
        onChange={vi.fn()}
        onSend={handleSend}
        isGenerating={false}
      />
    );

    const textarea = screen.getByRole('textbox');
    fireEvent.keyDown(textarea, { key: 'Enter', shiftKey: true });
    expect(handleSend).not.toHaveBeenCalled();
  });

  it('shows stop button and triggers onStop when generating', () => {
    const handleStop = vi.fn();
    render(
      <ChatInput
        value="Streaming question"
        onChange={vi.fn()}
        onSend={vi.fn()}
        onStop={handleStop}
        isGenerating={true}
      />
    );

    const stopBtn = screen.getByRole('button', { name: /Stop generation/i });
    expect(stopBtn).toBeInTheDocument();
    fireEvent.click(stopBtn);
    expect(handleStop).toHaveBeenCalledTimes(1);
  });
});
