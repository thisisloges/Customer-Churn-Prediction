import shutil
from pathlib import Path

import joblib
import xgboost as xgb

folder = Path(__file__).parent
model_file = folder / "CusChurnPred.joblib"
backup = folder / "CusChurnPred_original.joblib"


def load_booster(self, state):
    raw = bytes(state.pop("handle"))
    key = b"L\x00\x00\x00\x00\x00\x00\x00\x05Model"
    start = raw.index(key) + len(key)
    booster = xgb.Booster()
    booster.load_model(bytearray(raw[start:-1]))
    self.__dict__.update(booster.__dict__)
    self.__dict__.update(state)
    booster.handle = None


if not backup.exists():
    shutil.copy(model_file, backup)

xgb.Booster.__setstate__ = load_booster
bundle = joblib.load(backup)
joblib.dump(bundle, model_file)
print("Model fixed")
