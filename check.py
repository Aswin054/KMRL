import os

def show_tree(start, prefix=""):
    for item in os.listdir(start):
        path = os.path.join(start, item)
        print(prefix + "|-- " + item)
        if os.path.isdir(path):
            show_tree(path, prefix + "    ")

show_tree(".")
