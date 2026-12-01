#!/usr/bin/env bash
# End-to-end smoke test of the whole API with curl (Git Bash on Windows works).
# Needs a FRESH seed and a running API:
#   npm run db:seed && npm run build && node dist/main.js   (in another terminal)
#   bash test/api-smoke.sh
# Each line shows: what is tested -> expected status, then the actual status and the start of the body.
# It changes data, so run npm run db:seed again afterwards.

J='Content-Type: application/json'; U=localhost:3000
r() { local label=$1; shift; local out; out=$(curl -s -w "\n%{http_code}" "$@"); printf "%-50s %s  %s\n" "$label" "$(tail -1 <<<"$out")" "$(head -1 <<<"$out" | cut -c1-100)"; }
tok() { curl -s -X POST $U/auth/login -H "$J" -d "{\"email\":\"$1\",\"password\":\"password123\"}" | node -pe "JSON.parse(require('fs').readFileSync(0)).accessToken"; }
js() { node -pe "const b=JSON.parse(process.argv[1]); $1" "$2"; }
T="Authorization: Bearer $(tok traveler@tripnest.tn)"; P="Authorization: Bearer $(tok provider@tripnest.tn)"; A="Authorization: Bearer $(tok admin@tripnest.tn)"
echo "== destinations"
r "list (public) -> 200" $U/destinations
r "by slug djerba -> 200" $U/destinations/djerba
r "unknown slug -> 404" $U/destinations/atlantis
r "create as traveler -> 403" -X POST $U/destinations -H "$T" -H "$J" -d '{"name":"Kairouan","slug":"kairouan","region":"Kairouan","description":"Holy city with the Great Mosque.","countryId":1}'
r "create as admin -> 201" -X POST $U/destinations -H "$A" -H "$J" -d '{"name":"Kairouan","slug":"kairouan","region":"Kairouan","description":"Holy city with the Great Mosque.","countryId":1}'
r "duplicate slug -> 409" -X POST $U/destinations -H "$A" -H "$J" -d '{"name":"K2","slug":"kairouan","region":"Kairouan","description":"Holy city with the Great Mosque.","countryId":1}'
r "delete destination with listings -> 409" -X DELETE $U/destinations/3 -H "$A"
r "delete empty destination -> 204" -X DELETE $U/destinations/7 -H "$A"
echo "== listings"
js "'search page 1 size 2: '+b.items.length+' items of total '+b.total" "$(curl -s "$U/listings?pageSize=2")"
js "'STAY in djerba: '+b.items.map(i=>i.title)" "$(curl -s "$U/listings?type=STAY&destination=djerba")"
js "'q=tour maxPrice=150: '+b.items.map(i=>i.title+' '+i.price)" "$(curl -s "$U/listings?q=tour&maxPrice=150")"
r "bad query pageSize=500 -> 400" "$U/listings?pageSize=500"
js "'detail 1: '+b.title+' | rating '+b.averageRating+' ('+b.reviewCount+') | provider '+JSON.stringify(b.provider)" "$(curl -s $U/listings/1)"
r "detail abc -> 400" $U/listings/abc
r "detail 999 -> 404" $U/listings/999
r "create as traveler -> 403" -X POST $U/listings -H "$T" -H "$J" -d '{"type":"STAY","title":"x","description":"y","price":1,"destinationId":1}'
NEW=$(curl -s -X POST $U/listings -H "$P" -H "$J" -d '{"type":"EXPERIENCE","title":"Camel ride at sunset","description":"One hour camel ride in the dunes near Tozeur.","price":60,"maxGuests":4,"durationHours":1,"destinationId":4}')
NID=$(js "b.id" "$NEW"); echo "create experience as provider -> id $NID"
r "durationHours on a STAY -> 400" -X POST $U/listings -H "$P" -H "$J" -d '{"type":"STAY","title":"Room","description":"A nice simple room.","price":50,"durationHours":2,"destinationId":1}'
r "unknown destination -> 400" -X POST $U/listings -H "$P" -H "$J" -d '{"type":"STAY","title":"Room","description":"A nice simple room.","price":50,"destinationId":999}'
r "update own listing price -> 200" -X PATCH $U/listings/$NID -H "$P" -H "$J" -d '{"price":65}'
OTHERP=$(curl -s -X POST $U/auth/register -H "$J" -d '{"email":"other.provider@mail.tn","password":"secret123","firstName":"Other","lastName":"Provider","role":"PROVIDER"}' | node -pe "'Authorization: Bearer '+JSON.parse(require('fs').readFileSync(0)).accessToken")
r "other provider edits it -> 403" -X PATCH $U/listings/$NID -H "$OTHERP" -H "$J" -d '{"price":1}'
r "admin edits it -> 200" -X PATCH $U/listings/$NID -H "$A" -H "$J" -d '{"maxGuests":4}'
echo "== bookings"
r "STAY overlapping seed (Apr 11-12) -> 409" -X POST $U/bookings -H "$T" -H "$J" -d '{"listingId":3,"startDate":"2027-04-11","endDate":"2027-04-12","guests":2}'
r "STAY back-to-back (Apr 13-15) -> 201" -X POST $U/bookings -H "$T" -H "$J" -d '{"listingId":3,"startDate":"2027-04-13","endDate":"2027-04-15","guests":2}'
r "STAY without endDate -> 400" -X POST $U/bookings -H "$T" -H "$J" -d '{"listingId":1,"startDate":"2027-05-01"}'
r "in the past -> 400" -X POST $U/bookings -H "$T" -H "$J" -d '{"listingId":1,"startDate":"2020-05-01","endDate":"2020-05-03"}'
r "too many guests -> 400" -X POST $U/bookings -H "$T" -H "$J" -d '{"listingId":1,"startDate":"2027-05-01","endDate":"2027-05-03","guests":9}'
r "provider books own listing -> 400" -X POST $U/bookings -H "$P" -H "$J" -d '{"listingId":1,"startDate":"2027-05-01","endDate":"2027-05-03"}'
r "someone else's trip -> 404" -X POST $U/bookings -H "$P" -H "$J" -d '{"listingId":2,"startDate":"2027-05-01","endDate":"2027-05-03","tripId":1}'
B=$(curl -s -X POST $U/bookings -H "$T" -H "$J" -d '{"listingId":1,"startDate":"2027-05-01","endDate":"2027-05-04","guests":2,"tripId":1}')
BID=$(js "b.id" "$B"); js "'STAY 3 nights x 220 -> total '+b.totalPrice+' '+b.status+'/'+b.paymentStatus+' trip='+b.trip.title" "$B"
E=$(curl -s -X POST $U/bookings -H "$T" -H "$J" -d "{\"listingId\":$NID,\"startDate\":\"2027-05-02\",\"guests\":3}")
js "'EXPERIENCE 3 guests x 65 -> total '+b.totalPrice" "$E"
r "experience +2 guests (cap 4) -> 409" -X POST $U/bookings -H "$T" -H "$J" -d "{\"listingId\":$NID,\"startDate\":\"2027-05-02\",\"guests\":2}"
r "experience +1 guest -> 201" -X POST $U/bookings -H "$T" -H "$J" -d "{\"listingId\":$NID,\"startDate\":\"2027-05-02\",\"guests\":1}"
r "provider pays traveler's booking -> 404" -X POST $U/bookings/$BID/pay -H "$P"
r "pay -> 200" -X POST $U/bookings/$BID/pay -H "$T"
r "pay again -> 409" -X POST $U/bookings/$BID/pay -H "$T"
r "provider sees booking on own listing -> 200" $U/bookings/$BID -H "$P"
r "other provider sees it -> 404" $U/bookings/$BID -H "$OTHERP"
js "'mine (traveler): '+b.length+' bookings'" "$(curl -s $U/bookings/mine -H "$T")"
js "'received (provider): '+b.length+' bookings'" "$(curl -s $U/bookings/received -H "$P")"
r "received as traveler -> 403" $U/bookings/received -H "$T"
echo "== reviews"
r "listing never booked (2) -> 403" -X POST $U/reviews -H "$T" -H "$J" -d '{"listingId":2,"rating":4,"comment":"Nice place"}'
r "pending-only booking (7) -> 403" -X POST $U/reviews -H "$T" -H "$J" -d '{"listingId":7,"rating":4,"comment":"Nice tour"}'
r "confirmed booking (3) -> 201" -X POST $U/reviews -H "$T" -H "$J" -d '{"listingId":3,"rating":4,"comment":"Perfect beach stay"}'
r "review again -> 409" -X POST $U/reviews -H "$T" -H "$J" -d '{"listingId":3,"rating":4,"comment":"Again and again"}'
r "rating 7 -> 400" -X POST $U/reviews -H "$T" -H "$J" -d '{"listingId":3,"rating":7,"comment":"Too good"}'
js "'reviews of listing 3: '+b.map(x=>x.rating+' by '+x.user.firstName)" "$(curl -s "$U/reviews?listingId=3")"
js "'listing 3 now rated '+b.averageRating+' ('+b.reviewCount+')'" "$(curl -s $U/listings/3)"
r "provider deletes traveler review -> 403" -X DELETE $U/reviews/1 -H "$P"
r "admin deletes review -> 204" -X DELETE $U/reviews/1 -H "$A"
echo "== cancel"
js "'cancel paid booking -> '+b.status+'/'+b.paymentStatus" "$(curl -s -X POST $U/bookings/$BID/cancel -H "$T")"
r "cancel again -> 409" -X POST $U/bookings/$BID/cancel -H "$T"
r "dates free again: rebook -> 201" -X POST $U/bookings -H "$T" -H "$J" -d '{"listingId":1,"startDate":"2027-05-01","endDate":"2027-05-04","guests":2}'
echo "== trips"
js "'my trips: '+b.map(t=>t.title+' ('+t._count.bookings+' bookings)')" "$(curl -s $U/trips -H "$T")"
js "'trip 1: '+b.destinations.map(d=>d.name)+' | bookings '+b.bookings.map(x=>x.listing.title)" "$(curl -s $U/trips/1 -H "$T")"
r "someone else's trip -> 404" $U/trips/1 -H "$P"
r "create end<start -> 400" -X POST $U/trips -H "$T" -H "$J" -d '{"title":"Bad","startDate":"2027-06-10","endDate":"2027-06-01"}'
r "create -> 201" -X POST $U/trips -H "$T" -H "$J" -d '{"title":"North coast weekend","startDate":"2027-06-01","endDate":"2027-06-03","destinationIds":[1,2]}'
r "unknown destination -> 400" -X POST $U/trips -H "$T" -H "$J" -d '{"title":"Bad dest","startDate":"2027-06-01","endDate":"2027-06-03","destinationIds":[999]}'
r "patch end before existing start -> 400" -X PATCH $U/trips/1 -H "$T" -H "$J" -d '{"endDate":"2027-01-01"}'
js "'patch destinations -> '+b.destinations.map(d=>d.name)" "$(curl -s -X PATCH $U/trips/1 -H "$T" -H "$J" -d '{"destinationIds":[3]}')"
r "delete trip 2 -> 204" -X DELETE $U/trips/2 -H "$T"
r "booking 1 out of its trip -> 200" -X PATCH $U/bookings/1/trip -H "$T" -H "$J" -d '{"tripId":null}'
r "booking 1 back into trip 1 -> 200" -X PATCH $U/bookings/1/trip -H "$T" -H "$J" -d '{"tripId":1}'
r "booking into unknown trip -> 404" -X PATCH $U/bookings/1/trip -H "$T" -H "$J" -d '{"tripId":999}'
r "someone else's booking into a trip -> 404" -X PATCH $U/bookings/1/trip -H "$P" -H "$J" -d '{"tripId":null}'
js "'trip 1 booking currency: '+b.bookings[0].listing.destination.country.currency" "$(curl -s $U/trips/1 -H "$T")"
echo "== users"
r "update my profile -> 200" -X PATCH $U/users/me -H "$T" -H "$J" -d '{"phone":"+216 55 123 456"}'
r "add favorite 5 -> 204" -X PUT $U/users/me/favorites/5 -H "$T"
r "add favorite 5 again -> 204" -X PUT $U/users/me/favorites/5 -H "$T"
r "favorite unknown listing -> 404" -X PUT $U/users/me/favorites/999 -H "$T"
js "'my favorites: '+b.map(f=>f.listing.title)" "$(curl -s $U/users/me/favorites -H "$T")"
r "remove favorite 5 -> 204" -X DELETE $U/users/me/favorites/5 -H "$T"
r "admin: change own role -> 400" -X PATCH $U/users/1/role -H "$A" -H "$J" -d '{"role":"TRAVELER"}'
r "traveler: make self admin -> 403" -X PATCH $U/users/3/role -H "$T" -H "$J" -d '{"role":"ADMIN"}'
r "admin: promote user 4 -> 200" -X PATCH $U/users/4/role -H "$A" -H "$J" -d '{"role":"TRAVELER"}'
r "user 4 (now traveler) creates listing -> 403" -X POST $U/listings -H "$OTHERP" -H "$J" -d '{"type":"STAY","title":"Room","description":"A nice simple room.","price":50,"destinationId":1}'
r "admin deletes user 4 -> 204" -X DELETE $U/users/4 -H "$A"
r "deleted user's token -> 401" $U/auth/me -H "$OTHERP"
js "'admin all listings: '+b.length" "$(curl -s $U/listings/all -H "$A")"
r "delete listing with bookings -> 409" -X DELETE $U/listings/1 -H "$P"
echo "== availability search"
js "'stays free 11-12 Apr 2027 (no bungalow): '+b.items.map(l=>l.title)" "$(curl -s "$U/listings?type=STAY&checkIn=2027-04-11&checkOut=2027-04-12")"
js "'djerba stays 13-15 Apr (bungalow free again): '+b.items.map(l=>l.title)" "$(curl -s "$U/listings?type=STAY&destination=djerba&checkIn=2027-04-13&checkOut=2027-04-15")"
js "'sahara 14 Apr for 5 (full -> none): '+b.items.length" "$(curl -s "$U/listings?destination=tozeur&type=EXPERIENCE&checkIn=2027-04-14&guests=5")"
r "checkOut before checkIn -> 400" "$U/listings?checkIn=2027-04-14&checkOut=2027-04-10"
echo "== countries delete"
r "delete Tunisia (has destinations) -> 409" -X DELETE $U/countries/1 -H "$A"
r "traveler deletes a country -> 403" -X DELETE $U/countries/1 -H "$T"
echo "== password reset (the link is printed in the API log)"
r "forgot, unknown email -> 200 (same answer)" -X POST $U/auth/forgot-password -H "$J" -d '{"email":"nobody@example.com"}'
r "forgot, real email -> 200" -X POST $U/auth/forgot-password -H "$J" -d '{"email":"traveler@tripnest.tn"}'
r "reset with a bad token -> 400" -X POST $U/auth/reset-password -H "$J" -d '{"token":"aaaaaaaaaaaaaaaaaaaaaaaaaaaa","password":"newpass123"}'
r "no token on trips -> 401" $U/trips
echo "== hash leak check:"; for path in users users/me/favorites bookings/received reviews auth/me; do curl -s $U/$path -H "$A" | grep -c passwordHash; done | tr '\n' ' '; echo
