# Scanning

[← Overview](../../README.md) · [🇩🇪 Deutsch](../de/scanning.md)

<!-- toc -->
- **[Scanning in the app](#scanning-in-the-app)**
- **[Barcode list](#barcode-list)**
- **[Your own QR codes](#your-own-qr-codes)**: [Label sheet](#label-sheet) · [Print a label right away](#print-a-label-right-away)
- **[NFC tags](#nfc-tags)**: [Take one by tag](#take-one-by-tag) · [Compartments](#compartments)
- **[iOS Shortcut for the original Zwilling codes](#ios-shortcut-for-the-original-zwilling-codes)**: [1. Find the webhook URL](#1-find-the-webhook-url) · [2. Create the Shortcut (once)](#2-create-the-shortcut-once) · [3. Use it](#3-use-it)
- **[QR codes and NFC tags in short](#qr-codes-and-nfc-tags-in-short)**
- **[Scanning: which codes Larder understands](#scanning-which-codes-larder-understands)**
<!-- /toc -->

There are four ways to get from a container to its entry in the dashboard. They can be mixed freely. For an inventory, the [serial scan](dashboard.md#selecting-several-containers) selects many containers in a row.

## Scanning in the app

In the Home Assistant app (**iOS and Android**) the dashboard has **one 📷 button** at the top of every page (since 5.0; also a quick action on the start page). It opens the app's own scanner and recognises what was scanned – **both kinds of container codes** (your own and the original Zwilling codes), barcodes of bought products and compartment labels:

- **Barcode of a product (EAN):** the packs of this product with every place (−1, open, move, one pack more).
- **Compartment label:** the [compartment view](#compartments).

- **Known container:** its card opens; an empty container opens the fill dialog right away. The event `larder_dose_scanned` fires as with any other scan.
- **Zwilling code that has not been added yet** (administrators): the dialog **[New container](containers.md#new-container-in-one-step)** opens, the code is already linked.
- **Anything else:** the scanner says "Not a Larder code" and stays open for the next try.

The button only appears in the app on a device with a camera, not in a desktop browser. Outside the app, use the camera app for your own codes and the [iOS Shortcut](#ios-shortcut-for-the-original-zwilling-codes) for Zwilling codes.

## Barcode list

**More → 🔖 Barcode list** (administrators, since 7.31): Larder remembers the product of every barcode. After a scan this order counts:

1. your **own list** (entered, confirmed or learned when putting away)
2. an **imported list**
3. **Open Food Facts** as before

The first two also work offline. A hit is always a suggestion you can change before saving; nothing in stock is renamed.

**Bought again?** The barcode remembers content and empty weight of the *full* pack, whether it is counted in grams or pieces, its kind, place and compartment. The next time you put it away everything is there again (*💾 remembered: 200 g · empty 35 g*), even if none was left. 200 g and 1 kg of the same product keep their own values. The newest value always counts. Opening date, rest, best-before date and price belong to the single pack and are not remembered. Products without a barcode are recognised by their name.

**Filling it:** new packs are added by themselves when you put them away. After the update one button takes over all barcodes in stock, once. If two different products in stock carry the same barcode, the list names them.

**Read a file** takes CSV or JSON:

```csv
ean,brand,name,pack_grams,aromas
4000000000006,Example Brand,Example Mint,200,"mint,lemon"
```

`ean` and `name` are required, `pack_grams` is the content of the full pack. The **preview** shows what is new, what is already known and what contradicts – you decide per barcode. Invalid barcodes (check digit) and doubles are named and not taken over. Columns Larder does not know (like `aromas`) are kept and come back with **Save as CSV**. Larder ships no list and downloads none.

## Your own QR codes

Every container has the image entity **QR code**. Print it and stick it on the container (open the container's device or the **QR code** entity, save or print the image; the content is also in the attribute `qr_content`).

Scanning it with the camera app works **like an NFC tag**: the Home Assistant app opens the **Larder** dashboard on that container, an empty one right with the fill dialog, and the event `larder_dose_scanned` fires (with `source: qr`) for your automations. The code contains the ID of the container (`homeassistant://navigate/larder?cc=<ID>`), not the device ID, so it stays valid if you delete the container and add it again. If you have several Home Assistant servers in the app, it asks which one you mean.

The same codes work in the [serial scan](dashboard.md#selecting-several-containers) of the dashboard.

> Codes printed before version 2.0 still open the device page of the container. Print them again to get the new behaviour.

### Label sheet

<p align="center"><img src="../images/dashboard-labels-en.png" width="250" alt="Print labels"></p>

To print many labels at once: **More → 🖨 Print labels** in the dashboard (all containers), or select containers and press **🖨 Labels**. Then choose

- the **format**: an A4 sheet with 3 × 8 (70 × 36 mm), 3 × 7 (70 × 42.3 mm) or 2 × 4 (105 × 74 mm) labels, as sold by Avery Zweckform, Herma and others, or a **label printer** (62 × 29 mm like Brother DK-11209, 54 × 25 mm like Dymo 11352, 89 × 36 mm like Dymo 99012; one label per page),
- **Skip labels already used** (A4 only), to continue on a partly used sheet,
- **what goes on the label**, at least one of: **QR code**, **container name**, **contents**, **best-before date**, **nutrition** (kcal, Nutri-Score, allergens, from the [nutrition](containers.md#nutrition) of the container). Without the QR code the text is centred and larger, nice for containers with an [NFC tag](#nfc-tags). The text is sized to fill the label and wraps onto a second line instead of being cut off. The contents alone suit containers that always hold the same (sugar, rice); the date is meant for labels that do not stay on the container (e.g. freezer bags); with only the name the label stays valid when the contents change,
- the **design**: plain, frame, notched corners or **handwriting** (jar label with a handwritten font, [Kalam](https://fonts.google.com/specimen/Kalam), SIL Open Font License). the **text colour** (black, dark blue, dark green, dark red or brown; QR code and frame stay black) or **inverted** (chalkboard look: black label with white text and frame, the QR code on a white patch so it scans reliably; uses a lot of ink, and a normal printer cannot print white on black paper),
- **Larder symbol in the middle of the QR code** (highest error correction; left out on very small labels where it would make scanning unreliable),
- **Cutting lines**, for plain paper.

**Create PDF** makes a link; tap **Open PDF**. In the Home Assistant app it opens in the browser, from where you print or share it. Print at **100 %** (not "fit to page") so the codes hit the labels. The link is valid for five minutes. Your choices are remembered on the device.

### Print a label right away

Since 7.44, **off by default**. With a label printer in Home Assistant, Larder prints a label after something was put away: name, best-before or use-by date, day it was stored, place and QR code.

<p align="center"><img src="../images/label-62x29-en.png" width="350" alt="Finished label with QR code, name, best-before date, storing day and place"></p>

**Setting it up**

1. Switch on **Settings → Devices & services → Larder → Configure → Features → Print a label right away**.
2. Import the blueprint **Larder – print label** and enter the action of your printer under *Print* (examples below).
3. **More → 🏷 Set up label printer** (administrators): *ask every time* or *print right away*, what for (containers and bags from the start), in which places, and the size. **Print a test label** tries it all out.

[![Import blueprint](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Fprint_label.yaml)

**Good to know**

- **The question** comes up on the devices of the person who put it away. Whoever answers first prints. A second tap on another device prints nothing.
- **Print right away** is for at most 10 new entries at once. With more, for example after an import, Larder asks.
- **Print again:** **🏷 Print label** on the card of an entry and in the compartment view.
- Moving, taking and undoing print nothing. Adding to an entry that is already there does not print again either.
- **If the printer does not print**, everything is put away all the same. Larder says so when the blueprint reports an error or no answer comes for a minute.
- **Switched off** there is nothing of it: no question, no button, no event. The [label sheet](#label-sheet) stays.

**Examples for the printer.** Larder knows no printers, it delivers a finished black and white picture. What the action is called exactly is in the guide of your printer integration. The examples follow those guides but were not tested with real printers.

[Niimbot](https://github.com/eigger/hass-niimbot) (size 50 × 30, 40 × 30 or 40 × 12 mm):

```yaml
- action: niimbot.print
  target:
    device_id: YOUR_DEVICE
  data:
    width: "{{ width }}"
    height: "{{ height }}"
    payload:
      - type: dlimg
        url: "{{ image_url }}"
        x: 0
        y: 0
        xsize: "{{ width }}"
        ysize: "{{ height }}"
```

[ESC/POS receipt printer](https://github.com/cognitivegears/ha-escpos-thermal-printer) (switch on *Allow local image URLs* there, or the integration refuses addresses of the home network):

```yaml
- action: escpos_printer.print_image
  data:
    image: "{{ image_url }}"
    dither: threshold
```

A service of your own, for example for Brother QL, over a webhook (address and fields as its guide says):

```yaml
# configuration.yaml
rest_command:
  print_label:
    url: "http://192.168.1.20:8013/print"
    method: post
    content_type: application/json
    payload: '{"image": "{{ image_url }}", "width": {{ width }}, "height": {{ height }}}'
```

```yaml
- action: rest_command.print_label
  data:
    image_url: "{{ image_url }}"
    width: "{{ width }}"
    height: "{{ height }}"
```

**For your own automations:** the event `larder_label_print` comes once per label, with `image_url` (valid for one hour, no login), `width`, `height`, `size`, `product`, `best_before_text`, `stored_text`, `place`, `qr`, `kind`, `device_id`, `reason` (`put_away`, `again`, `test`) and `print_id`. When done, answer with the event `larder_label_printed`: `print_id`, plus `ok: false` and `error` when it did not work.

## NFC tags

Instead of printing a QR code you can stick an NFC tag on the container. This uses Home Assistant's own **tags**: every scan fires a `tag_scanned` event, and the integration remembers which tag belongs to which container. Tags with a name in Settings → Tags (used for something else) are ignored.

**Writing a sticker** (5.3.1). Wherever Larder writes a new sticker – in the dialog *New container* and when adding bags, **✍ Write a new sticker** on the card of a container without a tag, **✍ Write sticker** in a compartment, NFC for several bags – a step of its own comes up: **📡 Write now** opens the app's writer, **📡 Write again** if no window opened, **Done** goes on. A blank sticker cannot be *scanned* (the phone only reads written tags); so there is a button of its own for writing.

**New tag? Just scan it** (5.3). A tag Larder does not know yet asks **📡 New NFC tag – what is it for?**: since 7.48 first **🥡 New container** (administrators) and **🛍 New bag**, both created, filled and linked [in one step](containers.md#new-container-in-one-step); else a **compartment** (place and compartment, with the compartments in use as suggestions), an **existing container** (administrators), since 6.23 **🔌 As a rechargeable** (see [batteries & rechargeables](household.md#batteries--rechargeables)), since 6.20 **📲 As a shortcut** (opens put away, take out, add or shopping, see [quick access](good-to-know.md#quick-access)) or **Ignore** (never ask again). With the dashboard open the question appears there, otherwise the scanning phone gets a notification that opens it (setting *NFC: notify the phone*). The event `larder_unknown_tag` (`tag_id`, `scanned_by`) fires as well.

**Quickest way:** hold a written sticker to the phone and choose **🥡 New container**. If the sticker is still blank (only in the Home Assistant app): **＋** on the **Larder** page **→ Container**, enter the content, tap **✍ Write a blank sticker**, then **Create**. Larder creates the container and links the new tag, then the app opens its writer. The button only appears on a phone that can write NFC tags.

If you already have a tag written with the Home Assistant app (Settings → Companion App → NFC, or Settings → Tags), link it instead:

1. **Link it to a container** in the dashboard (administrators): on the card press **Link NFC tag** and hold the phone to the tag. For a new container simply scan the tag (see above).
2. **Scan it later.** If the dashboard is open, it opens the container (an empty one with the fill dialog). Otherwise the scanning phone (Companion app) gets a notification, and tapping it opens the dashboard on that container. iPhones show their own banner after reading a tag, tap it first.

For your own automations a linked scan fires the event `larder_dose_scanned` (`cc`, `device_id`, `name`, `scanned_by`). The notification can be switched off in the settings ("NFC: notify the phone"). One container has at most one tag, and a tag belongs to one container.

### Take one by tag

Since 7.13: the blueprint **Larder – take one by NFC tag or QR code** takes one out with a scan, e.g. a roll of toilet paper. Create a tag under *Settings → Tags* (write it to an NFC sticker or print it as a QR code) and choose it in the blueprint with product and amount. On a scan **the phone that scanned** asks *Take 1× toilet paper?* – **Yes** books it out with `larder.take` and says *Toilet paper taken – 7 left*, **No** or no answer does nothing. Without the question it is taken right away. Since 7.23 the confirmation has an **↩ Undo** button (for the person who scanned and for administrators), and the journal says who it was. **Important:** up to 7.22 the blueprint stopped with an error after the scan. Please import it once more (*overwrite*), your automation stays.

[![Import blueprint](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fyan14%2Fha-larder%2Fblob%2Fmain%2Fblueprints%2Fautomation%2Flarder%2Ftag_take.yaml)

### Compartments

**Where should it go?** (since 6.2) When you add bags or packs or fill a container whose place varies, Larder suggests the compartment as soon as the contents are typed: where exactly this product already is, else where it was last time, else – in the chosen place – the compartment with the least in it. A hint under the field says why; a compartment you type yourself is never replaced. Similar products never count (*Heinz Ketchup* is not *Heinz Ketchup Zero*).

<p align="center"><img src="../images/dashboard-place-en.png" width="250" alt="Compartment"></p>

A **compartment** (a place with a compartment, e.g. *Cellar · top shelf*, or a whole place) can get its own NFC tag or QR label. Scanning it opens the compartment: everything that is there, the oldest best-before date first, each row with **− number ＋**, date and **⋯** for everything else, plus **📷 Scan**, **☑ Select**, **＋ Missing here** and **📋 Start stocktake** for exactly this compartment (since 7.25, see [Stocktake](stocktake.md#stocktake)).

- **Set up:** the easiest way is to scan a new tag at the compartment (see *New tag? Just scan it* above). Otherwise open the compartment – **More → 🏷 Compartments & tags** lists every compartment with its tag status, **🏷** next to the compartment on a card or next to each heading of the Larder page sorted by *place and compartment* opens it directly. At the top of the compartment view **📡 NFC tag** links a tag that is already written (hold the phone to it) or **✍ Write sticker** links right away and lets the app write a blank sticker; **🖨 Label** prints a QR label for the compartment; in *Compartments & tags* you can tick several compartments and print their labels at once. Everyone in the household can do this.
- **Scan:** with the dashboard open it shows the compartment right away; otherwise the scanning phone gets a notification that opens it (setting *NFC: notify the phone*). A QR label is scanned with **📷** in the dashboard or the phone camera.
- The event `larder_compartment_scanned` (`area_id`, `compartment`, `name`, `items`, `source`) is for your own automations.
- The tag belongs to the compartment name: if you rename the compartment of the entries, link the tag again.

## iOS Shortcut for the original Zwilling codes

This way is meant for the **printed Zwilling QR codes** when you want to scan them **without opening the Home Assistant app first** (e.g. from the Home Screen or the Action button). Inside the app, [📷](#scanning-in-the-app) does the same without any setup. For codes you created yourself you do not need it, just scan them with the camera app.

On **Android** there is no built-in equivalent; use [📷 in the app](#scanning-in-the-app).

The QR code contains a link with the scheme `zwilling://`, which belongs to the discontinued Zwilling app. The **camera app is not suitable** for it: it wants to open the link in the Zwilling app and does not give you the text to copy. The Shortcut only reads out the text and does not open the link.

### 1. Find the webhook URL

Settings → Devices & services → **Larder** → **Configure** on one of the containers. The dialog shows the webhook URL, built like `https://<your-HA-URL>/api/webhook/<long-secret-ID>`. The URL is the same for all containers, so you only need it once. You can close the Configure window with "Submit" afterwards, it changes nothing.

The long ID is the access protection, so treat the URL like a password. Which address is shown at the front (internal or external) depends on your Home Assistant configuration. When you are away from home the Shortcut only works with an address that is reachable from outside.

### 2. Create the Shortcut (once)

Shortcuts app → new shortcut with these actions, in this order:

1. **Scan QR/Bar Code**
2. **Get Contents of URL**:
   - URL: your webhook URL from step 1
   - Tap "Show More", method **POST**, request body **JSON**
   - "Add new field": type **Text**, key `code`, value: the result of action 1 (pick the "QR/Bar Code" variable from the variable bar)
3. **Get Dictionary Value**: key `app_url`, from "Contents of URL"
4. **Open URLs**: opens the value from action 3

<p align="center"><img src="../images/ios-shortcut.png" width="360" alt="The finished Shortcut (German iOS, example URL)"></p>

The screenshot shows the finished Shortcut. Replace `ha.example.org` and `DEINE-WEBHOOK-ID` with your own address and the ID from step 1.

Give it a name, e.g. "Scan container". Using the share icon you can add it to the Home Screen or assign it to the Action button. On the first run iOS asks for camera access and whether the Shortcut may access the URL.

### 3. Use it

Run the Shortcut and scan the QR code on the container. The Home Assistant app then opens:

- **Container known:** on the dashboard "Larder" with the card of the container. An empty container opens the **Fill** dialog straight away (see [Filling containers](containers.md#filling-containers)).
- **Container new:** on the dashboard "Larder", where the **[New container](containers.md#new-container-in-one-step)** dialog opens with the scanned code already linked. Enter what goes in and tap **Create**. This needs an administrator account; other users get a note with the scanned code.

If you have several Home Assistant servers in the app, it asks which one you mean when opening.

## QR codes and NFC tags in short

- **Containers** carry their own QR code (or the original Zwilling code) or an NFC tag; **compartments** (a drawer, a box, a shelf) get a tag or QR label of their own, so a scan shows everything that is there.
- **Blank stickers cannot be scanned** – the phone only reads written tags. Choose **✍ Write a blank sticker** / **✍ Write a new sticker**: a step of its own opens the app's writer (**Write again** if no window opened).
- **A new tag that is already written** can simply be scanned: Larder asks whether it is for a compartment, a container, a [quick access](good-to-know.md#quick-access) or should be ignored.
- **Tags with a name in Settings → Tags** belong to something else and are never touched.
- Details: [Scanning](scanning.md).

## Scanning: which codes Larder understands

A scan with **📷** in the dashboard (the scanner of the Home Assistant app) checks in this order:

| Code | What for | How |
|---|---|---|
| **Larder's own QR code** | container, bag, compartment | print labels under **More → Print** ([Your own QR codes](#your-own-qr-codes)) |
| **Code of a rechargeable or a change** | *Charged or empty?* or *Changed today?* | **📷 Scan code** in the edit dialog ([Rechargeables](household.md#batteries--rechargeables), [Changes](household.md#changes)) |
| **Barcode (EAN/UPC)** on bought goods | find, take out or put away the product | just scan – Open Food Facts & co. know the name |
| **Zwilling code** on Zwilling containers | the container with type and size | just scan |

- **The code a device already has counts too** – nothing to stick on: the small **Data Matrix code** with the serial number on a power-tool battery (e.g. *Einhell Power X-Change: Art.-Nr. 45.113.99, Ser.-Nr. 4WUMFZX*), a QR code or barcode with the serial number on a device or filter. Larder compares the whole content; a code always belongs to exactly one rechargeable or change.
- **Formats**: the scanner of the Home Assistant app (iPhone and Android) reads QR, **Data Matrix**, Aztec, PDF417 and the usual barcodes (EAN-8/13, UPC, Code 39/93/128, ITF). Very small Data Matrix codes need good light and a little distance until the picture is sharp.
- **NFC tags** are not read with 📷 but held to the phone; Larder assigns a new tag at its first scan – container, compartment, [quick access](good-to-know.md#quick-access), rechargeable or change. The QR code of a Home Assistant tag (*…/tag/…*) counts as the same tag.
- **Without the app** (Shortcut, another scanner): the [scan webhook](scanning.md) understands the same codes and opens the rechargeable or change in the dashboard.
