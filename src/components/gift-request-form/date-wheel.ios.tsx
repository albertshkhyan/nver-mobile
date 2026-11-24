import { DatePicker, Host } from '@expo/ui/swift-ui';
import { datePickerStyle, labelsHidden } from '@expo/ui/swift-ui/modifiers';

import type { DateWheelProps } from './date-wheel.types';

/** iOS: the phone's own date wheel (SwiftUI DatePicker, wheel style); no day before `minimumDate`. */
export function DateWheel({ value, minimumDate, onChange, colorScheme }: DateWheelProps) {
  return (
    <Host matchContents colorScheme={colorScheme} style={{ alignSelf: 'stretch' }}>
      <DatePicker
        selection={value}
        range={{ start: minimumDate }}
        displayedComponents={['date']}
        onDateChange={onChange}
        modifiers={[datePickerStyle('wheel'), labelsHidden()]}
      />
    </Host>
  );
}
