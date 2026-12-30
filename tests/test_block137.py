"""7.52 (Block 137, #506): recipes as a QR code and a link, export as a file and reading it again completely."""

import base64
import io
import json
from pathlib import Path
import random
import re
import zipfile
import zlib

import pytest

from custom_components.larder import recipe_import
from custom_components.larder.recipe_book import async_get_recipe_book
from custom_components.larder.recipe_export import folder_name, from_larder, recipe_json
from custom_components.larder.recipe_import import DATA_UPLOAD, parse_file
from custom_components.larder.recipe_pictures import async_get_recipe_pictures
from custom_components.larder.recipe_share import (
    MAX_CODE,
    SHARE_URL,
    ShareError,
    decode,
    encode,
    find_code,
    share_link,
    share_qr,
)
from homeassistant.core import HomeAssistant

from .test_disposable import _ws
from .test_recipes import _setup, auto_enable_custom_integrations  # noqa: F401

LASAGNE = {
    "id": "x", "title": "Lasagne „al forno“ 🍝", "ingredients": ["Für die Soße:", "500 g Hackfleisch", "2 Zwiebeln"], "steps": ["Zwiebeln würfeln.", "Schichten."],
    "servings": 4, "minutes": 90, "work_minutes": 30, "url": "https://example.org/lasagne?a=1&b=2", "note": "geheim", "rating": 5, "tags": ["Ofen"],
    "cooked": [{"at": "2026-12-01T18:00:00+01:00", "by": "Yan"}],
}
JPEG = b"\xff\xd8\xff\xe0" + b"x" * 200


def _pack(data, prefix="1") -> str:
    packer = zlib.compressobj(9, zlib.DEFLATED, -15)
    raw = data if isinstance(data, bytes) else json.dumps(data).encode()
    return prefix + base64.urlsafe_b64encode(packer.compress(raw) + packer.flush()).decode().rstrip("=")


def test_there_and_back() -> None:
    code = encode(LASAGNE)
    assert re.fullmatch(r"1[\w-]+", code, re.ASCII)
    assert decode(code) == {k: LASAGNE[k] for k in ("title", "ingredients", "steps", "servings", "minutes", "work_minutes", "url")}
    unpacked = zlib.decompress(base64.urlsafe_b64decode(code[1:] + "=="), -15).decode()
    assert not any(word in unpacked for word in ("geheim", "Yan", "Ofen", "rating"))  # nothing personal


@pytest.mark.parametrize(
    ("code", "error"),
    [
        ("", "broken"), ("1", "broken"), ("1!!", "broken"), ("2abc", "version"), ("1" + "A" * MAX_CODE, "too_big"), ("1AAAA", "broken"),
        (_pack([1, 2]), "broken"), (_pack({"t": "x"}), "broken"), (_pack({"t": 5, "i": "no list"}), "broken"), (_pack(b"\xff\xfe"), "broken"),
        (_pack(b"[" * 60_000), "broken"), (_pack({"t": "Bombe", "i": ["a" * 5_000_000]}), "too_big"), (_pack({"t": "x", "i": ["y"]})[:-6], "broken"),
    ],
)
def test_broken_and_malicious_codes(code, error) -> None:
    with pytest.raises(ShareError) as err:
        decode(code)
    assert err.value.code == error


def test_what_comes_in_is_cleaned() -> None:
    recipe = decode(_pack({"t": "A\u202eB\x00\nC" + "x" * 500, "i": ["<b>1</b>", 5, None, {"a": 1}, *["z"] * 300], "s": ["l" * 900], "p": 0, "m": True, "w": 99999, "u": "javascript:alert(1)", "note": "x"}))
    assert recipe["title"].startswith("AB Cx") and len(recipe["title"]) == 120
    assert recipe["ingredients"][:3] == ["<b>1</b>", "5", "z"] and len(recipe["ingredients"]) <= 100 and len(recipe["steps"][0]) == 300
    assert set(recipe) == {"title", "ingredients", "steps"}
    for url in ("https://a.de/\"><script>", "ftp://x", "https://a b"):
        assert "url" not in decode(_pack({"t": "x", "i": ["y"], "u": url}))


def test_find_code() -> None:
    link = share_link(LASAGNE)
    code = link.split("#")[1]
    assert link.startswith(SHARE_URL + "#1")
    for text in (link, f"Schau mal: {link} – lecker!", link.replace("/r/#", "/r#"), link.replace("/r/#", "/r/?lang=de#"), link.replace("/r/#", "/r/index.html#")):
        assert find_code(text) == code
    for text in ("", "https://yan14.github.io/ha-larder/", "https://example.org/r/#1abc", "#1abc"):
        assert find_code(text) is None


def test_qr() -> None:
    svg, logo = share_qr(share_link(LASAGNE))
    assert logo is True and svg.startswith("<svg") and "Lasagne" not in svg and svg.count('rx="') == 5
    rng = random.Random(1)
    steps = ["".join(rng.choices("abcdefghijklmnopqrstuvwxyz ", k=200)) for _ in range(24)]
    middle, logo = share_qr(share_link({"title": "Lang", "steps": steps[:9]}))
    assert logo is False and middle.count('rx="') == 0
    assert share_qr(share_link({"title": "Sehr lang", "steps": steps})) is None


def test_qr_can_be_read() -> None:
    """Read by a decoder, with the symbol in the middle (only where the library is installed)."""
    zxingcpp = pytest.importorskip("zxingcpp")
    image = pytest.importorskip("PIL.Image")
    draw = pytest.importorskip("PIL.ImageDraw")
    for recipe in (LASAGNE, {**LASAGNE, "steps": [f"Schritt {i} mit {i * 7919} g und {i * 31} ml" for i in range(24)]}):
        link = share_link(recipe)
        svg, logo = share_qr(link)
        assert logo
        size = int(re.search(r'viewBox="-4 -4 (\d+)', svg).group(1))
        picture = image.new("L", (size * 6, size * 6), 255)
        pen = draw.Draw(picture)
        for x, y, w in re.findall(r"M(\d+) (\d+)h(\d+)", svg):
            pen.rectangle([(int(x) + 4) * 6, (int(y) + 4) * 6, (int(x) + int(w) + 4) * 6 - 1, (int(y) + 5) * 6 - 1], 0)
        for x, y, w, h, fill in re.findall(r'<rect x="([\d.]+)" y="([\d.]+)" width="([\d.]+)" height="([\d.]+)" rx="[\d.]+" fill="(#\w+)"', svg):
            box = [(float(x) + 4) * 6, (float(y) + 4) * 6, (float(x) + float(w) + 4) * 6, (float(y) + float(h) + 4) * 6]
            pen.rectangle(box, 255 if fill == "#fff" else 0)
        assert [r.text for r in zxingcpp.read_barcodes(picture)] == [link]


def test_demo_codes_fit_the_recipes() -> None:
    text = (Path(__file__).parent.parent / "docs/demo/share-data.js").read_text()
    data = json.loads(text[text.index("{") : text.rindex("}") + 1])
    page = (Path(__file__).parent.parent / "docs/demo/dashboard.html").read_text()
    assert len(data) == 8 and all(f'title: "{decode(v["link"].split("#")[1])["title"]}"' in page for v in data.values())


async def _book(hass: HomeAssistant):
    hass.config.language = "de"
    await _setup(hass, "AAAA")
    return await async_get_recipe_book(hass)


async def test_share_and_read(hass: HomeAssistant, hass_ws_client, hass_admin_user) -> None:
    book = await _book(hass)
    recipe = await book.async_save(title="Suppe", ingredients=["500 g Linsen"], steps=["Kochen"], servings=4, url="https://example.org/s")
    shared = (await _ws(hass, hass_ws_client, type="larder/recipe_share", recipe_id=recipe["id"]))["result"]
    assert shared["logo"] is True and decode(find_code(shared["link"]))["ingredients"] == ["500 g Linsen"]
    half = (await _ws(hass, hass_ws_client, type="larder/recipe_share", recipe_id=recipe["id"], servings=2))["result"]
    assert decode(find_code(half["link"])) == {"title": "Suppe", "ingredients": ["250 g Linsen"], "steps": ["Kochen"], "servings": 2, "url": "https://example.org/s"}
    tin = (await _ws(hass, hass_ws_client, type="larder/recipe_share", recipe_id=recipe["id"], scale=0.5))["result"]
    assert decode(find_code(tin["link"]))["ingredients"] == ["250 g Linsen"]
    assert (await _ws(hass, hass_ws_client, type="larder/recipe_share", recipe_id="nope"))["error"]["code"] == "not_found"
    # read again: from the link and from a message; nothing is loaded and nothing saved
    for msg in ({"type": "larder/recipe_from_url", "url": shared["link"]}, {"type": "larder/recipe_from_text", "text": f"Probier das:\n{shared['link']}"}):
        read = (await _ws(hass, hass_ws_client, **msg))["result"]["recipe"]
        assert read == {"title": "Suppe", "ingredients": ["500 g Linsen"], "steps": ["Kochen"], "servings": 4, "url": "https://example.org/s", "source": "link", "shared": True}
    assert len(book.as_list()) == 1
    for link, code in ((shared["link"][:-9], "share_broken"), (f"{SHARE_URL}#9abc", "share_version")):
        assert (await _ws(hass, hass_ws_client, type="larder/recipe_from_url", url=link))["error"]["code"] == code
        assert (await _ws(hass, hass_ws_client, type="larder/recipe_from_text", text=link))["error"]["code"] == code
    assert (await _ws(hass, hass_ws_client, type="larder/recipe_from_url", url="https://example.org/" + "x" * 600))["error"]["code"] == "unreadable"
    hass_admin_user.groups = []  # sharing is for everyone, taking over for administrators
    assert "result" in await _ws(hass, hass_ws_client, type="larder/recipe_share", recipe_id=recipe["id"])
    for msg in ({"type": "larder/recipe_from_url", "url": shared["link"]}, {"type": "larder/recipe_export"}):
        assert (await _ws(hass, hass_ws_client, **msg))["error"]["code"] == "unauthorized"


async def test_print_with_the_recipe(hass: HomeAssistant, hass_client) -> None:
    book = await _book(hass)
    recipe = await book.async_save(title="Suppe", ingredients=["1 Karotte"], steps=["Kochen"])
    client = await hass_client()
    assert 'class="share"' not in await (await client.get(f"/api/larder/recipe.html?id={recipe['id']}")).text()
    page = await (await client.get(f"/api/larder/recipe.html?id={recipe['id']}&share=1")).text()
    assert '<div class="share"><svg' in page and "mit der Kamera scannen" in page


def test_folder_names() -> None:
    taken: set[str] = set()
    assert [folder_name(t, taken) for t in ("Käse-Spätzle (süß)", "käse spätzle süß", "../../etc", "🍝", "🍕")] == ["Kaese-Spaetzle suess", "kaese spaetzle suess", "etc", "Recipe", "Recipe 2"]


def test_open_format() -> None:
    """What other apps read, and nothing personal in a file for others."""
    data = recipe_json(LASAGNE, personal=False, photo=True)
    assert data["@type"] == "Recipe" and data["name"] == LASAGNE["title"] and data["recipeInstructions"] == LASAGNE["steps"]
    assert (data["recipeYield"], data["totalTime"], data["prepTime"], data["keywords"], data["image"]) == (4, "PT90M", "PT30M", "Ofen", "full.jpg")
    text = json.dumps(data)
    assert "geheim" not in text and "Yan" not in text and "rating" not in text
    assert "geheim" in json.dumps(recipe_json(LASAGNE, personal=True, photo=False))
    without = {k: v for k, v in data.items() if k != "larder"}
    assert parse_file("recipe.json", json.dumps(without).encode())[0]["title"] == LASAGNE["title"]  # like any schema.org file


def test_a_changed_export_is_checked() -> None:
    assert from_larder({"larder": {"title": 5}}) is None and from_larder({"larder": {"title": "x"}}) is None
    recipe, extra = from_larder({"larder": {
        "title": "T" * 500, "ingredients": ["a", 5, "b" * 900], "steps": "no", "minutes": -1, "servings": True, "rating": 9, "url": "javascript:x", "image_url": "http://x", "favorite": "yes",
        "diets": ["vegan", "x"], "created": "gestern", "original": {"title": ""}, "cooked_count": 1,
        "cooked": [{"at": "nie"}, "x", {"at": "2026-12-01T10:00:00+01:00", "by": 5, "plate": "../../x.jpg", "cost": "viel"}, {"at": "2026-12-02T10:00:00+01:00", "plate": "plate-2.jpg", "servings": 2}],
        "substitutes": [{"for": "Ei", "use": []}, 7],
    }})
    assert len(recipe["title"]) == 120 and recipe["ingredients"] == ["a", "b" * 300] and set(recipe) == {"title", "ingredients", "steps"}
    assert extra == {"diets": ["vegan"], "cooked": [{"at": "2026-12-01T10:00:00+01:00"}, {"at": "2026-12-02T10:00:00+01:00", "servings": 2, "plate": "plate-2.jpg"}], "cooked_count": 2}


async def test_backup_and_back(hass: HomeAssistant, hass_ws_client, hass_client) -> None:
    book = await _book(hass)
    pictures = await async_get_recipe_pictures(hass)
    cake = await book.async_save(
        title="Käsekuchen", ingredients=["Boden:", "200 g Mehl"], steps=["Backen"], minutes=90, work_minutes=20, servings=12, diets=["vegetarian"], tags=["Süß"],
        url="https://example.org/k", equipment=["oven", "Räucherofen"], note="Omas\nRezept", image_url="https://example.org/k.jpg",
        original={"title": "Cheesecake", "ingredients": ["200 g flour"], "steps": ["Bake"]},
    )
    soup = await book.async_save(title="Suppe", ingredients=["1 Karotte"], steps=[])
    await book.async_rate(cake["id"], 5, True)
    await book.async_note_cooked(cake["id"], "Yan", 6)
    await book.async_set_plate(cake["id"], None, "old-plate")
    book.substitutes = [{"id": "s1", "for": "Mehl", "use": ["Dinkelmehl"], "recipe_id": cake["id"]}, {"id": "s2", "for": "Ei", "use": ["Apfelmus"]}]
    await book.async_save_cookbook({"name": "Sonntag", "recipe_ids": [cake["id"], soup["id"]]})
    await book.async_save_cookbook({"name": "Süßes", "filter": {"tags": ["Süß"]}})
    await pictures.async_save(cake["id"], JPEG)
    await pictures.async_save("old-plate", JPEG + b"plate")
    before = json.loads(json.dumps(book.get(cake["id"])))

    client = await hass_client()
    job = (await _ws(hass, hass_ws_client, type="larder/recipe_export", personal=True))["result"]
    assert job["count"] == 2
    res = await client.get(job["path"])
    raw = await res.read()
    assert res.status == 200 and "larder-recipes-" in res.headers["Content-Disposition"]
    with zipfile.ZipFile(io.BytesIO(raw)) as archive:
        assert sorted(archive.namelist()) == ["Recipes/Kaesekuchen/full.jpg", "Recipes/Kaesekuchen/plate-1.jpg", "Recipes/Kaesekuchen/recipe.json", "Recipes/Suppe/recipe.json", "larder.json"]
    assert (await client.get("/api/larder/recipe_export/nope")).status == 404

    # an empty Larder: only the soup is still there
    await book.async_delete(cake["id"])
    await pictures.async_save(cake["id"], None)
    for cookbook in list(book.cookbooks):
        await book.async_delete_cookbook(cookbook["id"])
    data = await (await client.post("/api/larder/recipe_import?name=larder.zip", data=raw)).json()
    assert (data["count"], data["duplicates"], data["photos"], data["cookbooks"], data["formats"]) == (2, 1, 1, 2, ["larder"])
    assert "Omas" not in json.dumps(data)  # the rest waits on the server
    path = hass.data["larder"][DATA_UPLOAD]["path"]
    assert path.exists()
    result = (await _ws(hass, hass_ws_client, type="larder/recipe_import", recipes=data["recipes"], token=data["token"]))["result"]
    assert result == {"added": 1, "skipped": 1, "full": False, "cookbooks": 2}
    assert not path.exists() and DATA_UPLOAD not in hass.data["larder"]
    back = next(r for r in book.as_list() if r["title"] == "Käsekuchen")
    after = json.loads(json.dumps(back))
    plate = after["cooked"][0].pop("plate")
    before["cooked"][0].pop("plate")
    assert {k: v for k, v in after.items() if k not in ("id", "source")} == {k: v for k, v in before.items() if k not in ("id", "source")}
    assert pictures.read(back["id"]) == JPEG and pictures.read(plate) == JPEG + b"plate"
    books = {c["name"]: c for c in book.cookbooks}
    assert books["Sonntag"]["recipe_ids"] == [back["id"], soup["id"]] and books["Süßes"]["filter"] == {"tags": ["Süß"]}
    assert [(s["for"], s.get("recipe_id")) for s in book.substitutes] == [("Ei", None), ("Mehl", back["id"])]


async def test_delete_with_a_filter_cookbook(hass: HomeAssistant, hass_ws_client) -> None:
    """Deleting a recipe failed as soon as there was a cookbook that collects by a filter."""
    book = await _book(hass)
    recipe = await book.async_save(title="A", ingredients=["1 Ei"], steps=[])
    await book.async_save_cookbook({"name": "Beste", "filter": {"min_rating": 4}})
    assert (await _ws(hass, hass_ws_client, type="larder/recipe_delete", recipe_id=recipe["id"]))["success"]
    assert book.as_list() == []


async def test_export_a_part(hass: HomeAssistant, hass_ws_client, hass_client) -> None:
    book = await _book(hass)
    a = await book.async_save(title="A", ingredients=["1 Ei"], steps=[], note="privat")
    b = await book.async_save(title="B", ingredients=["1 Ei"], steps=[])
    cookbook = await book.async_save_cookbook({"name": "Eins", "recipe_ids": [b["id"]]})
    client = await hass_client()
    for msg, names in (({"recipe_ids": [a["id"], "nope", a["id"]]}, ["Recipes/A/recipe.json"]), ({"cookbook": cookbook["id"]}, ["Recipes/B/recipe.json"])):
        job = (await _ws(hass, hass_ws_client, type="larder/recipe_export", **msg))["result"]
        with zipfile.ZipFile(io.BytesIO(await (await client.get(job["path"])).read())) as archive:
            assert archive.namelist() == names and b"privat" not in archive.read(names[0])
    for msg in ({"recipe_ids": ["nope"]}, {"cookbook": "nope"}):
        assert (await _ws(hass, hass_ws_client, type="larder/recipe_export", **msg))["error"]["code"] == "not_found"


async def test_upload_limits_and_bad_files(hass: HomeAssistant, hass_ws_client, hass_client, monkeypatch) -> None:
    book = await _book(hass)
    client = await hass_client()
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w") as archive:  # another app's file: a photo that is none, and a broken entry
        archive.writestr("Recipes/Tee/recipe.json", json.dumps({"@type": "Recipe", "name": "Tee", "recipeIngredient": ["1 Beutel"]}))
        archive.writestr("Recipes/Tee/full.jpg", b"<html>")
        archive.writestr("larder.json", json.dumps({"cookbooks": [{"name": "Tees", "recipe_ids": ["weg", 5]}, {"name": 5}, "x", {"name": "F", "filter": {"min_rating": "viel"}}]}))
    raw = buffer.getvalue()
    first = await (await client.post("/api/larder/recipe_import?name=a.zip", data=raw)).json()
    path = hass.data["larder"][DATA_UPLOAD]["path"]
    second = await (await client.post("/api/larder/recipe_import?name=a.zip", data=raw)).json()
    assert not path.exists() and first["token"] != second["token"]  # only the last upload waits
    result = (await _ws(hass, hass_ws_client, type="larder/recipe_import", recipes=second["recipes"], token=second["token"]))["result"]
    assert result["added"] == 1 and result["cookbooks"] == 1 and (await async_get_recipe_pictures(hass)).read(book.as_list()[0]["id"]) is None
    # an old preview: the recipes still come, without the rest
    assert (await _ws(hass, hass_ws_client, type="larder/recipe_import", recipes=first["recipes"], token=first["token"], skip_duplicates=False))["result"]["added"] == 1
    monkeypatch.setattr(recipe_import, "MAX_UPLOAD", 100)
    assert (await client.post("/api/larder/recipe_import?name=a.zip", data=raw)).status == 413

    async def chunks():
        yield raw

    assert (await client.post("/api/larder/recipe_import?name=a.zip", data=chunks())).status == 413  # no length given
    assert len(book.as_list()) == 2


def test_large_photos_get_small(tmp_path) -> None:
    image = pytest.importorskip("PIL.Image")
    big = io.BytesIO()
    image.effect_noise((2400, 1800), 90).convert("RGB").save(big, "JPEG", quality=95)
    path = tmp_path / "x.zip"
    with zipfile.ZipFile(path, "w") as archive:
        archive.writestr("full.jpg", big.getvalue())
        archive.writestr("bad.jpg", b"\xff\xd8" + b"x" * 700_000)
    small = recipe_import.read_photo(path, "full.jpg")
    assert len(big.getvalue()) > 600_000 > len(small) and image.open(io.BytesIO(small)).size == (640, 480)
    assert recipe_import.read_photo(path, "bad.jpg") is None and recipe_import.read_photo(path, "none.jpg") is None


def test_page_loads_nothing_from_elsewhere() -> None:
    folder = Path(__file__).parent.parent / "docs/share"
    page = (folder / "index.html").read_text()
    assert "default-src 'none'" in page and not re.search(r'(?:src|href)="(?:https?:)?//', page)
    script = (folder / "share.js").read_text()
    assert "innerHTML" not in script and "fetch(" not in script and "insertAdjacentHTML" not in script
    workflow = (folder.parent.parent / ".github/workflows/pages.yml").read_text()
    assert "cp -r docs/share _site/r" in workflow and SHARE_URL.endswith("/ha-larder/r/")
