export type Segment = [number, number, number]; // [start_s, end_s, voltage_mV]

export type MotorSegments = {
  [motorName: string]: Segment[];
};

export type TimeCell = {
  motorName: string;
  segmentIndex: number;
  startS: number;
  endS: number;
  voltage: number;
};
