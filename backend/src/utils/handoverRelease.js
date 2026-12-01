const Listing = require('../models/Listing');
const paymentStore = require('./paymentStore');
const { notify } = require('./notify');
const { sweepOffers } = require('./offers');
const { onDealCompleted } = require('./referrals');

// Releases the held payment, marks the listing sold, and tells both people.
// Same steps as the old manual confirm, used by the QR handover.
async function releaseAndComplete(listingId, buyerId) {
  const listing = await Listing.findById(listingId);
  if (!listing) return { ok: false, error: 'Listing not found' };

  const held = await paymentStore.getHeldByListingId(String(listing._id));
  if (!held) return { ok: false, error: 'There is no held payment for this item.' };
  if (String(held.buyerId) !== String(buyerId)) return { ok: false, error: 'Only the buyer who paid can confirm.' };

  const released = await paymentStore.releaseByListingId(String(listing._id));
  if (!released) return { ok: false, error: 'This payment has already been released.' };

  listing.status = 'sold';
  listing.meetupConfirmed = true;
  try {
    await listing.save();
  } catch (err) {
    await paymentStore.updateStatusByCheckoutId(released.checkoutRequestId, 'held');
    return { ok: false, error: 'Could not complete the handover. Please try again.' };
  }

  try {
    await sweepOffers({ listing: listing._id });
  } catch (e) {
    console.error('sweepOffers failed:', e.message);
  }

  const link = `/listings/${listing._id}`;
  await notify({
    userId: listing.seller,
    actorId: buyerId,
    type: 'meetup_confirmed',
    title: 'Handover completed',
    body: `The buyer scanned your code for "${listing.title}". The deal is complete.`,
    link,
  });
  await notify({
    userId: listing.seller,
    actorId: buyerId,
    type: 'payment_status',
    title: 'Funds released to you',
    body: `Payment for "${listing.title}" has been released.`,
    link,
  });
  await notify({
    userId: listing.seller,
    actorId: buyerId,
    type: 'listing_sold',
    title: 'Your item has been sold',
    body: `"${listing.title}" has been marked as sold.`,
    link,
  });
  await notify({
    userId: buyerId,
    type: 'review_request',
    title: 'How was the handover?',
    body: `Rate the seller for "${listing.title}".`,
    link,
  });
    onDealCompleted([buyerId, listing.seller]).catch(() => {});

  return { ok: true, listing, amount: held.amount };
}

module.exports = { releaseAndComplete };