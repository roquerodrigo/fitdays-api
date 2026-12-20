/** A scale or other device bound to the account. */
export interface Device {
  bindAt: number;
  bleName: string;
  firmwareVersion: string;
  hardwareVersion: string;
  iotDeviceId: string;
  iotProductId: string;
  mac: string;
  model: string;
  productName: string;
  sn: string;
  subType: number;
  type: number;
}
