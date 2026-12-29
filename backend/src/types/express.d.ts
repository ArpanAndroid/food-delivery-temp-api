import { IUserDocument } from '../models/User';
import { IDeliveryPartnerDocument } from '../models/DeliveryPartner';

declare global {
  namespace Express {
    interface Request {
      user?: IUserDocument;
      deliveryPartner?: IDeliveryPartnerDocument;
    }
  }
}
