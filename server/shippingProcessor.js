/**
 * Public facade preserving all existing `server/shippingProcessor.js` exports.
 * Implementation is split cleanly under `./shipping/`.
 */
export {
  validateAndBuildPackage,
  buildShiprocketOrderPayload,
  assignSequentialOrderSkus,
} from './shipping/packageBuilder.js';

export {
  enqueueShippingJob,
  processShippingJob,
} from './shipping/jobQueue.js';

export {
  handleTrackingWebhook,
  syncOrderTracking,
  syncAllActiveShipments,
  cancelOrderShipment,
  createReturnShipment,
  deleteOrderAndShiprocket,
} from './shipping/shipmentActions.js';
