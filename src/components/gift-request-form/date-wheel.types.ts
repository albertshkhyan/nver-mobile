export type DateWheelProps = {
  /** The day shown when the picker opens. */
  value: Date;
  /** Today on the phone: no earlier day is offered (F-02 BR-28). */
  minimumDate: Date;
  /** The day the customer turned to; it is kept only when they tap "Done". */
  onChange: (date: Date) => void;
  colorScheme: 'light' | 'dark';
};
