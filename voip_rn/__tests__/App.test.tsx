/**
 * @format
 */

import 'react-native';
import React from 'react';
import App from '../App';

// Note: import explicitly to use the types shipped with jest.
import {it} from '@jest/globals';

// Note: test renderer must be required after react-native.
import renderer, {act} from 'react-test-renderer';

it('renders correctly', async () => {
  let component: renderer.ReactTestRenderer | undefined;

  await act(async () => {
    component = renderer.create(<App />);
  });

  await act(async () => {
    component?.unmount();
  });
});
