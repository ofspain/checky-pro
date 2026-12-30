"""T15 D04: the etcd snapshot CronJob's schedule, derived from data.etcd_snapshots.interval_minutes."""
import os
import sys
import unittest

import yaml

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from test_t02_tools import ConfigSandbox, render  # noqa: E402


class EtcdSnapshotScheduleTest(ConfigSandbox):
    def schedule(self, env):
        return yaml.safe_load(render.render(env)[f"ansible/generated/{env}/group_vars/all.yml"])[
            "data_etcd_snapshots_schedule"]

    def test_hourly_is_the_top_of_every_hour(self):
        for env in render.envs():
            self.assertEqual(render.load(env)["data"]["etcd_snapshots"]["interval_minutes"], 60)
            self.assertEqual(self.schedule(env), "0 * * * *")

    def test_an_interval_that_divides_the_hour_is_every_n_minutes(self):
        for n, want in ((1, "*/1 * * * *"), (15, "*/15 * * * *"), (30, "*/30 * * * *")):
            with self.subTest(n=n):
                self.edit("prod", lambda c: c["data"]["etcd_snapshots"].__setitem__("interval_minutes", n))
                self.assertEqual(self.schedule("prod"), want)

    def test_an_interval_that_does_not_divide_the_hour_is_refused(self):
        for n in (7, 45, 59):
            with self.subTest(n=n):
                self.edit("prod", lambda c: c["data"]["etcd_snapshots"].__setitem__("interval_minutes", n))
                self.refused("prod", f"interval_minutes {n} does not divide the hour")

    def test_more_than_an_hour_is_refused_by_the_schema(self):
        self.edit("prod", lambda c: c["data"]["etcd_snapshots"].__setitem__("interval_minutes", 120))
        self.refused("prod", "120 is greater than the maximum of 60")


if __name__ == "__main__":
    unittest.main()
