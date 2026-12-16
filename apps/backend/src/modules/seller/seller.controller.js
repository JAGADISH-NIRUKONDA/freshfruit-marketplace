import * as sellerService from './seller.service.js';
import { getAccount } from './seller.eligibility.js';
import { successResponse } from '../../utils/response.js';

export const getAccountStatus = async (req, res, next) => {
  try {
    return successResponse(res, { data: await getAccount(req.user._id) });
  } catch (err) {
    next(err);
  }
};

export const getProfile = async (req, res, next) => {
  try {
    const data = await sellerService.getSellerProfile(req.user._id);
    return successResponse(res, {
      message: 'Seller farm profile fetched successfully',
      data,
    });
  } catch (err) {
    next(err);
  }
};

export const updateProfile = async (req, res, next) => {
  try {
    const data = await sellerService.updateSellerProfile(req.user._id, req.body);
    return successResponse(res, {
      message: 'Seller farm profile updated successfully',
      data,
    });
  } catch (err) {
    next(err);
  }
};

export const saveOnboarding = (submit) => async (req, res, next) => {
  try {
    const data = await sellerService.saveOnboarding(req.user._id, req.body, submit);
    return successResponse(res, { message: submit ? 'Application submitted' : 'Draft saved', data });
  } catch (err) {
    next(err);
  }
};

export const getStats = async (req, res, next) => {
  try {
    const data = await sellerService.getSellerStats(req.user._id);
    return successResponse(res, {
      message: 'Seller dashboard statistics fetched successfully',
      data,
    });
  } catch (err) {
    next(err);
  }
};

export const getProducts = async (req, res, next) => {
  try {
    const data = await sellerService.getSellerProducts(req.user._id, req.query);
    return successResponse(res, {
      message: 'Seller products retrieved successfully',
      data,
    });
  } catch (err) {
    next(err);
  }
};

export const createProduct = async (req, res, next) => {
  try {
    const data = await sellerService.createSellerProduct(req.user._id, req.body);
    return successResponse(res, {
      statusCode: 201,
      message: 'Product submitted for approval',
      data: { product: data },
    });
  } catch (err) {
    next(err);
  }
};

export const getProductById = async (req, res, next) => {
  try {
    const data = await sellerService.getSellerProductById(req.user._id, req.params.id);
    return successResponse(res, {
      message: 'Product retrieved successfully',
      data: { product: data },
    });
  } catch (err) {
    next(err);
  }
};

export const getProductApproval = async (req, res, next) => {
  try {
    const data = await sellerService.getProductApproval(req.user._id, req.params.id);
    return successResponse(res, { data });
  } catch (err) {
    next(err);
  }
};

export const resubmitProduct = async (req, res, next) => {
  try {
    const product = await sellerService.resubmitProduct(req.user._id, req.params.id);
    return successResponse(res, { message: 'Product resubmitted for approval', data: { product } });
  } catch (err) {
    next(err);
  }
};

export const updateProduct = async (req, res, next) => {
  try {
    const data = await sellerService.updateSellerProduct(req.user._id, req.params.id, req.body);
    return successResponse(res, {
      message: 'Product updated successfully',
      data: { product: data },
    });
  } catch (err) {
    next(err);
  }
};

const changeArchive = (restore) => async (req, res, next) => {
  try {
    const data = await sellerService.setProductArchive(req.user._id, req.params.id, restore);
    return successResponse(res, {
      message: restore ? 'Product restored' : 'Product archived',
      data,
    });
  } catch (err) {
    next(err);
  }
};

export const archiveProduct = changeArchive(false);
export const restoreProduct = changeArchive(true);

export const adjustStock = async (req, res, next) => {
  try {
    const data = await sellerService.adjustSellerInventory(req.user._id, req.params.id, req.body);
    return successResponse(res, {
      message: 'Inventory stock level adjusted successfully',
      data: { product: data },
    });
  } catch (err) {
    next(err);
  }
};

export const getInventory = async (req, res, next) => {
  try {
    const data = await sellerService.getSellerInventory(req.user._id, req.query);
    return successResponse(res, {
      message: 'Seller inventory retrieved successfully',
      data,
    });
  } catch (err) {
    next(err);
  }
};

