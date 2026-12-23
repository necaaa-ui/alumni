// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => {
  const addImage = vi.fn();
  const save = vi.fn();
  const html2canvas = vi.fn();
  const jsPDF = vi.fn(function () {
    this.internal = {
      pageSize: {
        getWidth: () => 842,
        getHeight: () => 595
      }
    };
    this.addImage = addImage;
    this.save = save;
  });

  return { addImage, save, html2canvas, jsPDF };
});

vi.mock('jspdf', () => ({ jsPDF: mocks.jsPDF }));
vi.mock('html2canvas', () => ({ default: mocks.html2canvas }));

import WebinarCertificate from './WebinarCertificate';

const completeDescriptor = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'complete');
const naturalWidthDescriptor = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'naturalWidth');

describe('WebinarCertificate download', () => {
  beforeEach(() => {
    mocks.addImage.mockReset();
    mocks.save.mockReset();
    mocks.jsPDF.mockClear();
    mocks.html2canvas.mockReset().mockResolvedValue({
      toDataURL: () => 'data:image/png;base64,certificate'
    });

    Object.defineProperty(HTMLImageElement.prototype, 'complete', {
      configurable: true,
      get: () => true
    });
    Object.defineProperty(HTMLImageElement.prototype, 'naturalWidth', {
      configurable: true,
      get: () => 1
    });
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    if (completeDescriptor) {
      Object.defineProperty(HTMLImageElement.prototype, 'complete', completeDescriptor);
    }
    if (naturalWidthDescriptor) {
      Object.defineProperty(HTMLImageElement.prototype, 'naturalWidth', naturalWidthDescriptor);
    }
  });

  it('downloads the generated PDF again when requested', async () => {
    render(<WebinarCertificate name="Jane Doe" programTitle="Webinar" date="December 7, 2026" />);

    const downloadButton = screen.getByRole('button', { name: 'Download Certificate' });
    fireEvent.click(downloadButton);
    await waitFor(() => expect(mocks.save).toHaveBeenCalledWith(
      'Jane Doe_Certificate.pdf',
      { returnPromise: true }
    ));

    fireEvent.click(downloadButton);
    await waitFor(() => expect(mocks.save).toHaveBeenCalledTimes(2));
    expect(mocks.html2canvas).toHaveBeenCalledTimes(2);
  });

  it('shows a generation error and allows the student to retry', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    mocks.html2canvas
      .mockRejectedValueOnce(new Error('canvas generation failed'))
      .mockRejectedValueOnce(new Error('canvas fallback generation failed'))
      .mockResolvedValueOnce({ toDataURL: () => 'data:image/png;base64,certificate' });

    render(<WebinarCertificate name="Jane Doe" />);
    fireEvent.click(screen.getByRole('button', { name: 'Download Certificate' }));

    const errorMessage = await screen.findByRole('alert');
    expect(errorMessage.textContent).toBe('Unable to generate the certificate PDF. Please try again.');

    fireEvent.click(screen.getByRole('button', { name: 'Download Certificate' }));
    await waitFor(() => expect(mocks.save).toHaveBeenCalledTimes(1));
  });
});
