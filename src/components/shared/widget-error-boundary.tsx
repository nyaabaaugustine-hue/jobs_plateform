'use client';

import { Component, type ReactNode } from 'react';
import { WidgetError } from '@/components/shared/widget-error';

type Props = { children: ReactNode; title?: string };
type State = { hasError: boolean };

/** Keeps a failed dashboard widget from taking down the whole dashboard. */
export class WidgetErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <WidgetError
          title={this.props.title}
          onRetry={() => this.setState({ hasError: false })}
        />
      );
    }
    return this.props.children;
  }
}
