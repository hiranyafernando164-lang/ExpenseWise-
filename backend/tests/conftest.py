import os, tempfile
os.environ["EXPENSEWISE_DB"] = os.path.join(tempfile.mkdtemp(), "test.db")
