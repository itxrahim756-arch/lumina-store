import { Router } from 'express';
import { DEFAULT_SETTINGS } from '../constants.js';
import { getSettings, resetStoreData, updateSettings } from '../settings.js';
import { ApiError } from '../validation.js';

const noop = (req, res, next) => next();

export function createSettingsRouter(db, { requireAdmin = noop } = {}) {
  const router = Router();

  router.get('/', (req, res) => {
    res.json({ settings: getSettings(db), defaults: DEFAULT_SETTINGS });
  });

  router.put('/', requireAdmin, (req, res) => {
    res.json({ settings: updateSettings(db, req.body), defaults: DEFAULT_SETTINGS });
  });

  router.post('/reset', requireAdmin, (req, res) => {
    if (req.body?.confirm !== 'DELETE') {
      throw new ApiError(400, 'Type DELETE to confirm resetting all store data.');
    }
    const settings = resetStoreData(db);
    res.json({ ok: true, settings, defaults: DEFAULT_SETTINGS });
  });

  return router;
}
